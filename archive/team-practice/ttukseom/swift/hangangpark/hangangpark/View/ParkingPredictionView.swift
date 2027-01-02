//
//  ParkingPredictionView.swift
//  hangangpark
//

import Foundation
import SwiftUI

struct ParkingPredictionView: View {
    @ObservedObject var viewModel: ParkingStatusViewModel
    var demoOnly = false

    var body: some View {
        ZStack {
            Color(red: 0.95, green: 0.97, blue: 0.99)
                .ignoresSafeArea()

            ScrollView {
                VStack(spacing: 22) {
                    header
                    hourSelector
                    predictionList
                }
                .padding(22)
            }
        }
        .navigationTitle("잔여 대수 예측")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Task { await viewModel.loadForecast(viewModel.query) }
                } label: {
                    Image(systemName: "arrow.clockwise")
                }
                .accessibilityLabel("주차 예측 새로고침")
                .disabled(viewModel.isPredicting)
            }
        }
        .task(id: viewModel.query) { [query = viewModel.query] in
            await viewModel.loadForecast(query)
        }
        .onDisappear { viewModel.clearForecast() }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("1~8시간 뒤 예측")
                .font(.largeTitle.weight(.bold))
                .foregroundStyle(.white)

            Text(viewModel.query.source == .demo
                 ? "잠실역 과거 입출차 기록 · 1,000면 가정"
                 : "뚝섬 한강공원 · 실시간 주차 현황 기준")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(.white)
            if let forecast = viewModel.forecast {
                Text(timeLabel(for: forecast))
                    .font(.footnote)
                    .foregroundStyle(.white.opacity(0.9))
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(red: 0.11, green: 0.34, blue: 0.72))
        .clipShape(RoundedRectangle(cornerRadius: 8))
    }

    private func timeLabel(for forecast: ParkingForecast) -> String {
        let format = DateFormatter()
        format.locale = Locale(identifier: "ko_KR")
        format.timeZone = TimeZone(identifier: "Asia/Seoul")
        format.dateFormat = "M월 d일 HH:mm"
        let target = forecast.asOf.addingTimeInterval(TimeInterval(forecast.hours * 3600))
        return "\(format.string(from: forecast.asOf)) 기준 → \(format.string(from: target)) 예측 (한국 시간)"
    }

    private var hourSelector: some View {
        VStack(alignment: .leading, spacing: 12) {
            if !demoOnly {
                Picker("예측 자료", selection: $viewModel.query.source) {
                    Text("뚝섬 실시간").tag(ParkingSource.live)
                    Text("잠실역 기록 시연").tag(ParkingSource.demo)
                }
                .pickerStyle(.segmented)
            }

            if viewModel.query.source == .demo {
                HStack {
                    Text("시연 날짜")
                        .font(.subheadline.weight(.semibold))
                    Spacer()
                    Picker("시연 날짜", selection: $viewModel.query.juneDay) {
                        ForEach(ForecastQuery.demoDays, id: \.self) { day in
                            Text("2026년 6월 \(day)일").tag(day)
                        }
                    }
                    .pickerStyle(.menu)
                    .labelsHidden()
                }
            }

            Text("예측 시간 · \(viewModel.query.hours)시간 뒤")
                .font(.headline)
                .foregroundStyle(Color(red: 0.12, green: 0.16, blue: 0.22))

            Picker("예측 시간", selection: $viewModel.query.hours) {
                ForEach(viewModel.predictionHours, id: \.self) { hour in
                    Text("\(hour)").tag(hour).accessibilityLabel("\(hour)시간 뒤")
                }
            }
            .pickerStyle(.segmented)
        }
        .padding(20)
        .background(.white)
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .shadow(color: .black.opacity(0.06), radius: 16, x: 0, y: 8)
    }

    private var predictionList: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let forecast = viewModel.forecast {
                HStack {
                    Text(forecast.source == .demo ? "잠실역 기록 시연" : "예측 잔여 대수")
                        .font(.title3.weight(.bold))
                        .foregroundStyle(Color(red: 0.12, green: 0.16, blue: 0.22))

                    if forecast.source == .live {
                        Spacer()
                        Text("총 \(forecast.totalAvailable)대")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(Color(red: 0.06, green: 0.52, blue: 0.48))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(Color(red: 0.89, green: 0.97, blue: 0.96))
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                    }
                }

                ForEach(forecast.lots) { lot in
                    PredictionLotRow(lot: lot, hour: forecast.hours)
                    if forecast.source == .demo, let actual = lot.actualAvailable {
                        LabeledContent("기록으로 계산한 잔여", value: "\(actual)대")
                            .font(.subheadline.weight(.medium))
                            .padding(.horizontal, 14)
                    }
                }
                Text(forecast.source == .demo
                     ? "잠실역의 과거 입출차 기록으로 잔여 대수를 계산했습니다. 실제 주차장의 빈자리 수와 다를 수 있습니다."
                     : "도착 시 실제 잔여 대수는 예측과 다를 수 있습니다.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            } else if let error = viewModel.forecastError {
                Text("예측을 불러오지 못했습니다.")
                    .font(.headline)
                Text(error)
                    .foregroundStyle(.secondary)
                Button("다시 조회") {
                    Task { await viewModel.loadForecast(viewModel.query) }
                }
            } else {
                ProgressView("\(viewModel.query.hours)시간 뒤 잔여 대수를 조회하고 있습니다.")
            }
        }
        .padding(20)
        .background(.white)
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .shadow(color: .black.opacity(0.06), radius: 16, x: 0, y: 8)
    }
}

private struct PredictionLotRow: View {
    let lot: ParkingForecast.Lot
    let hour: Int

    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 5) {
                Text(lot.parkinglotname)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color(red: 0.12, green: 0.16, blue: 0.22))
                Text("기준 시점 \(lot.available)대 → \(hour)시간 뒤")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }

            Spacer()

            VStack(alignment: .trailing, spacing: 4) {
                Text("모델 예측")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Text("\(lot.predictedAvailable)대")
                    .font(.title3.weight(.bold))
                    .foregroundStyle(Color(red: 0.16, green: 0.38, blue: 0.83))
            }
        }
        .padding(14)
        .background(Color(red: 0.97, green: 0.98, blue: 1.0))
        .clipShape(RoundedRectangle(cornerRadius: 8))
    }
}

#if DEBUG
// 로그인 화면에서 진입하는 시연은 계정이나 실시간 주차 화면과 상태를 공유하지 않습니다.
struct JamsilForecastDemo: View {
    @StateObject private var viewModel = ParkingStatusViewModel(initialSource: .demo)

    var body: some View {
        ParkingPredictionView(viewModel: viewModel, demoOnly: true)
    }
}

// 시뮬레이터의 Live Preview에서 로컬 데모 API를 호출합니다.
#Preview("잠실역 기록 시연 · 로컬 API") {
    @Previewable @StateObject var viewModel = ParkingStatusViewModel(
        apiClient: APIClient(baseURL: "http://localhost:8008"),
        initialSource: .demo
    )
    NavigationStack {
        ParkingPredictionView(viewModel: viewModel)
    }
}
#endif
