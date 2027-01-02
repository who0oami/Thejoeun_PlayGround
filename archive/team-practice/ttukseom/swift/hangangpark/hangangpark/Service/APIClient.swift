//
//  APIClient.swift
//  hangangpark
//

import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

struct APIClient {
    static let shared = APIClient()

    private let server: String
    private let session: URLSession

    // 시뮬레이터에서는 localhost, 기기에서는 Xcode Scheme의 FLOW_API_BASE_URL을 사용합니다.
    init(baseURL: String? = ProcessInfo.processInfo.environment["FLOW_API_BASE_URL"],
         session: URLSession = .shared) {
        server = baseURL?.trimmed ?? "http://localhost:8008"
        self.session = session
    }

    private func endpoint(_ path: String, query: [URLQueryItem] = []) throws -> URL {
        guard var parts = URLComponents(string: server),
              let scheme = parts.scheme?.lowercased(), ["http", "https"].contains(scheme),
              let host = parts.host, !host.isEmpty,
              parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil else {
            throw APIError.server("FLOW_API_BASE_URL에 올바른 서버 주소를 설정해 주세요.")
        }
        if parts.path.hasSuffix("/") { parts.path.removeLast() }
        parts.path += path
        if !query.isEmpty { parts.queryItems = query }
        guard let url = parts.url else { throw APIError.invalidResponse }
        return url
    }

    func login(email: String, password: String) async throws -> UserSession {
        let normalizedEmail = email.trimmed.lowercased()
        let body = UserLoginRequest(email: normalizedEmail, password: password)
        var request = URLRequest(url: try endpoint("/user/login"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(body)

        let (data, response) = try await session.data(for: request)
        try validate(data: data, response: response)

        if let response = try? JSONDecoder().decode(APIResponse<UserSession>.self, from: data) {
            return response.data
        }

        return UserSession(userid: 0, useremail: normalizedEmail, userage: nil, usersex: nil)
    }

    func sendSignupCode(email: String) async throws {
        let body = SendSignupCodeRequest(email: email.trimmed.lowercased())
        let _: SendCodeResponse = try await post("/user/send-code", body: body)
    }

    func signup(email: String, password: String, age: Int?, gender: String?, code: String) async throws {
        let body = UserSignupRequest(
            email: email.trimmed.lowercased(),
            password: password,
            age: age,
            gender: gender,
            code: code.trimmed
        )
        let _: EmptyAPIResponse = try await post("/user/signup", body: body)
    }

    func loadLiveParkingLots() async throws -> LiveParkingResponse {
        let response: LiveParkingResponse = try await get("/parkinglot/live")
        guard response.source == .live else { throw APIError.invalidResponse }
        let lots = response.data.filter { $0.parkinglotname.contains("뚝섬") }
        try validateLiveLots(lots.map { ($0.parkinglotname, $0.available, $0.capacity) })
        return LiveParkingResponse(source: response.source, data: lots)
    }

    func loadParkingForecast(_ selection: ForecastQuery) async throws -> ParkingForecast {
        guard (1...8).contains(selection.hours) else {
            throw APIError.server("1시간부터 8시간 사이에서 선택해 주세요.")
        }
        var query = [URLQueryItem(name: "hours", value: String(selection.hours))]
        if selection.source == .demo {
            guard ForecastQuery.demoDays.contains(selection.juneDay) else { throw APIError.invalidResponse }
            query.append(URLQueryItem(name: "source", value: "demo"))
            query.append(URLQueryItem(name: "day", value: selection.demoDate))
        }
        let response: APIResponse<ParkingForecast> = try await get("/parkinglot/predict", query: query)
        let forecast = response.data
        guard forecast.hours == selection.hours, forecast.source == selection.source else {
            throw APIError.invalidResponse
        }
        switch forecast.source {
        case .live:
            try validateLiveLots(forecast.lots.map { ($0.parkinglotname, $0.available, $0.capacity) })
        case .demo:
            let start = ISO8601DateFormatter().date(from: selection.demoDate + "T10:00:00+09:00")
            guard forecast.asOf == start, forecast.lots.count == 1, let lot = forecast.lots.first,
                  lot.parkinglotname == "잠실역", lot.capacity == 1000,
                  (0...lot.capacity).contains(lot.available) else {
                throw APIError.invalidResponse
            }
        }
        for lot in forecast.lots {
            guard (0...lot.capacity).contains(lot.predictedAvailable) else {
                throw APIError.invalidResponse
            }
            if let actual = lot.actualAvailable, !(0...lot.capacity).contains(actual) {
                throw APIError.invalidResponse
            }
        }
        return forecast
    }

    // 일부 구역이 누락되거나 중복되면 합계가 잘못 표시될 수 있습니다.
    private func validateLiveLots(_ lots: [(name: String, available: Int, capacity: Int)]) throws {
        let names = lots.map { $0.name.filter { !$0.isWhitespace } }
        guard lots.count == 4, Set(names).count == 4,
              lots.allSatisfy({ $0.name.contains("뚝섬") && $0.capacity > 0 &&
                  $0.capacity <= Int.max / 4 && (0...$0.capacity).contains($0.available) }) else {
            throw APIError.server("뚝섬 주차장 네 곳의 데이터를 모두 확인할 수 없습니다. 다시 조회해 주세요.")
        }
    }

    func loadFacilityRecommendations() async throws -> [FacilityRecommendation] {
        let response: APIResponse<[FacilityRecommendation]> = try await get("/facility/recommendations")
        return response.data
    }

    private func get<Response: Decodable>(_ path: String, query: [URLQueryItem] = []) async throws -> Response {
        let url = try endpoint(path, query: query)
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        let (data, response) = try await session.data(for: request)
        return try decode(data: data, response: response)
    }

    private func post<Request: Encodable, Response: Decodable>(_ path: String, body: Request) async throws -> Response {
        var request = URLRequest(url: try endpoint(path))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(body)

        let (data, response) = try await session.data(for: request)
        return try decode(data: data, response: response)
    }

    private func decode<Response: Decodable>(data: Data, response: URLResponse) throws -> Response {
        try validate(data: data, response: response)

        do {
            let decoder = JSONDecoder()
            decoder.dateDecodingStrategy = .iso8601
            return try decoder.decode(Response.self, from: data)
        } catch {
            throw APIError.decodingFailed
        }
    }

    private func validate(data: Data, response: URLResponse) throws {
        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }

        guard (200..<300).contains(httpResponse.statusCode) else {
            if let error = try? JSONDecoder().decode(APIErrorResponse.self, from: data) {
                throw APIError.server(error.detail)
            }
            throw APIError.server("서버 오류가 발생했습니다. (\(httpResponse.statusCode))")
        }
    }
}

extension String {
    var trimmed: String {
        trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var isBlank: Bool {
        trimmed.isEmpty
    }
}
