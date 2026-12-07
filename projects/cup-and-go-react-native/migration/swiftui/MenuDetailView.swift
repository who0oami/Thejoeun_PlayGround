import SwiftUI

// Standalone reference screen for the migration exercise.
// Add to an iOS SwiftUI sample target; no network or persistence is simulated.
struct MenuDetailView: View {
    let name: String
    let price: Int
    let onAdd: (Int) -> Void
    @State private var quantity = 1
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(name).font(.title.bold())
            Stepper("수량: \(quantity)", value: $quantity, in: 1...20)
            Text("합계: \(price * quantity)원")
            Button("장바구니에 담기") { onAdd(quantity) }
                .buttonStyle(.borderedProminent)
            Spacer()
        }
        .padding()
        .navigationTitle("메뉴 상세")
    }
}
