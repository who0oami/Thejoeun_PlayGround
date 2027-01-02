// Run against a local FastAPI instance with an empty observation database.
// Compile outside the iOS target together with APIClient and its Foundation models.
import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@main
struct ForecastSmoke {
    static func main() async throws {
        let client = APIClient.shared
        precondition(ForecastQuery(source: .demo).juneDay == 27)
        for day in [1, 27, 30] {
            for hour in [1, 8] {
                var query = ForecastQuery(source: .demo, hours: hour)
                if day != 27 { query.juneDay = day }
                let forecast = try await client.loadParkingForecast(query)
                guard forecast.source == .demo, forecast.hours == hour,
                      forecast.lots.count == 1, let lot = forecast.lots.first,
                      lot.parkinglotname == "잠실역", lot.capacity == 1000,
                      let actual = lot.actualAvailable, (0...1000).contains(actual),
                      (0...1000).contains(lot.predictedAvailable) else {
                    fatalError("Invalid historical forecast for \(query.demoDate) +\(hour)h")
                }
                print("PASS \(query.demoDate) +\(hour)h forecast=\(lot.predictedAvailable) recorded=\(actual)")
            }
        }

        // The app exposes a localized detail, so also check the wire status independently.
        let base = ProcessInfo.processInfo.environment["FLOW_API_BASE_URL"] ?? "http://localhost:8008"
        guard let url = URL(string: base.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
                            + "/parkinglot/predict?hours=1") else {
            fatalError("Invalid FLOW_API_BASE_URL")
        }
        let (body, response) = try await URLSession.shared.data(from: url)
        precondition((response as? HTTPURLResponse)?.statusCode == 503, "Expected 503 without observations")
        let detail = try JSONDecoder().decode(APIErrorResponse.self, from: body).detail
        precondition(!detail.isBlank)
        do {
            _ = try await client.loadParkingForecast(ForecastQuery(source: .live))
            fatalError("Live forecast must fail without observations")
        } catch APIError.server(let message) {
            precondition(message == detail, "The app must preserve the server's error detail")
            print("PASS live 503 · \(message)")
        }
    }
}
