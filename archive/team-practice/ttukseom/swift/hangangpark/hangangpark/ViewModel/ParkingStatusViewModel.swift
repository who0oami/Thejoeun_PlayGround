//
//  ParkingStatusViewModel.swift
//  hangangpark
//

import Combine
import Foundation

@MainActor
final class ParkingStatusViewModel: ObservableObject {
    @Published private(set) var live: LiveParkingResponse?
    @Published private(set) var liveError: String?
    @Published private(set) var forecast: ParkingForecast?
    @Published private(set) var forecastError: String?
    @Published var query: ForecastQuery {
        didSet {
            guard oldValue != query else { return }
            clearForecast()
        }
    }

    let predictionHours = Array(1...8)
    private let apiClient: APIClient
    private var liveRequest = UUID()
    private var forecastRequest = UUID()

    init(apiClient: APIClient = .shared, initialSource: ParkingSource = .live) {
        self.apiClient = apiClient
        query = ForecastQuery(source: initialSource)
    }

    var isLoading: Bool { live == nil && liveError == nil }
    var isPredicting: Bool { forecast == nil && forecastError == nil }

    var totalAvailable: Int? {
        live?.data.reduce(0) { $0 + $1.available }
    }

    func loadParkingLots() async {
        guard !Task.isCancelled else { return }
        let request = UUID()
        liveRequest = request
        live = nil
        liveError = nil
        do {
            let result = try await apiClient.loadLiveParkingLots()
            guard !Task.isCancelled, request == liveRequest else { return }
            live = result
        } catch {
            guard !Task.isCancelled, request == liveRequest else { return }
            liveError = message(for: error)
        }
    }

    func clearForecast() {
        // 같은 시간을 다시 선택하더라도 먼저 보낸 요청은 화면에 반영하지 않습니다.
        forecastRequest = UUID()
        forecast = nil
        forecastError = nil
    }

    func loadForecast(_ selection: ForecastQuery) async {
        guard !Task.isCancelled, query == selection else { return }
        clearForecast()
        let request = forecastRequest
        do {
            let result = try await apiClient.loadParkingForecast(selection)
            guard !Task.isCancelled, request == forecastRequest else { return }
            forecast = result
        } catch {
            guard !Task.isCancelled, request == forecastRequest else { return }
            forecastError = message(for: error)
        }
    }

    private func message(for error: Error) -> String {
        if let error = error as? APIError { return error.localizedDescription }
        return "주차 정보를 가져오지 못했습니다. 네트워크와 서버 연결을 확인한 뒤 다시 시도해 주세요."
    }
}
