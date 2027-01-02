//
//  ParkingLotStatus.swift
//  hangangpark
//

import Foundation

struct ParkingLotStatus: Decodable, Identifiable, Equatable {
    let parkinglotname: String
    let address: String
    let available: Int
    let capacity: Int
    let occupied: Int
    let occupancyRate: Double
    let statusLabel: String
    let latitude: Double
    let longitude: Double

    var id: String { "\(parkinglotname)-\(latitude)-\(longitude)" }

    private enum CodingKeys: String, CodingKey {
        case parkinglotname
        case address
        case available
        case capacity
        case occupied
        case occupancyRate = "occupancy_rate"
        case statusLabel = "status_label"
        case latitude
        case longitude
    }
}

enum ParkingSource: String, Decodable, Hashable {
    case live
    case demo
}

struct LiveParkingResponse: Decodable {
    let source: ParkingSource
    let data: [ParkingLotStatus]
}

struct ForecastQuery: Equatable {
    var source: ParkingSource
    var hours = 1
    var juneDay = 27

    static let demoDays = 1...30
    var demoDate: String { String(format: "2026-06-%02d", juneDay) }
}

struct ParkingForecast: Decodable {
    let hours: Int
    let asOf: Date
    let source: ParkingSource
    let lots: [Lot]

    var totalAvailable: Int {
        lots.reduce(0) { $0 + $1.predictedAvailable }
    }

    private enum CodingKeys: String, CodingKey {
        case hours, source, lots
        case asOf = "as_of"
    }

    struct Lot: Decodable, Identifiable {
        let parkinglotname: String
        let available: Int
        let capacity: Int
        let predictedAvailable: Int
        let actualAvailable: Int?

        var id: String { parkinglotname }

        private enum CodingKeys: String, CodingKey {
            case parkinglotname, available, capacity
            case predictedAvailable = "predicted_available"
            case actualAvailable = "actual_available"
        }
    }
}
