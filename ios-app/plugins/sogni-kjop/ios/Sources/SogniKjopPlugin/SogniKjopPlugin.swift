import Foundation
import UIKit
import StoreKit
import Capacitor

// Kjøp i appen for SOGNI på iPhone (StoreKit 2).
// Nettsiden i appen kaller dette via window.Capacitor.Plugins.SogniKjop.
// Selve abonnementet lagres av serveren (/api/apple), som spør Apple direkte om kjøpet er gyldig.
@objc(SogniKjopPlugin)
public class SogniKjopPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SogniKjopPlugin"
    public let jsName = "SogniKjop"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "current", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manage", returnType: CAPPluginReturnPromise)
    ]

    private var updates: Task<Void, Never>?

    public override func load() {
        // Fornyelser og kjøp som blir godkjent senere (f.eks. «Spør om kjøp») kommer her.
        updates = Task.detached { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let t) = result {
                    await t.finish()
                    self?.notifyListeners("transaction", data: SogniKjopPlugin.info(t, jws: result.jwsRepresentation))
                }
            }
        }
    }

    deinit { updates?.cancel() }

    static func info(_ t: Transaction, jws: String) -> [String: Any] {
        var d: [String: Any] = [
            "transactionId": String(t.id),
            "originalTransactionId": String(t.originalID),
            "productId": t.productID,
            "jws": jws
        ]
        if let e = t.expirationDate { d["expires"] = e.timeIntervalSince1970 * 1000 }
        if t.revocationDate != nil { d["revoked"] = true }
        return d
    }

    static func unit(_ p: Product.SubscriptionPeriod) -> String {
        switch p.unit {
        case .day: return "\(p.value)d"
        case .week: return "\(p.value)w"
        case .month: return "\(p.value)m"
        case .year: return "\(p.value)y"
        @unknown default: return "\(p.value)?"
        }
    }

    @objc func products(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let list = try await Product.products(for: ids)
                var out: [[String: Any]] = []
                for p in list {
                    var d: [String: Any] = [
                        "id": p.id,
                        "title": p.displayName,
                        "price": p.displayPrice,
                        "value": NSDecimalNumber(decimal: p.price).doubleValue
                    ]
                    if let s = p.subscription {
                        d["unit"] = SogniKjopPlugin.unit(s.subscriptionPeriod)
                        d["eligible"] = await s.isEligibleForIntroOffer
                        if let o = s.introductoryOffer {
                            d["intro"] = [
                                "mode": o.paymentMode == .freeTrial ? "free" : "paid",
                                "unit": SogniKjopPlugin.unit(o.period),
                                "count": o.periodCount
                            ] as [String: Any]
                        }
                    }
                    out.append(d)
                }
                call.resolve(["products": out])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("id mangler"); return }
        let account = call.getString("account").flatMap { UUID(uuidString: $0) }
        Task {
            do {
                guard let p = try await Product.products(for: [id]).first else { call.reject("not_found"); return }
                var opts: Set<Product.PurchaseOption> = []
                if let a = account { opts.insert(.appAccountToken(a)) }
                let r = try await p.purchase(options: opts)
                switch r {
                case .success(let v):
                    switch v {
                    case .verified(let t):
                        await t.finish()
                        var d = SogniKjopPlugin.info(t, jws: v.jwsRepresentation)
                        d["status"] = "ok"
                        call.resolve(d)
                    case .unverified(_, _):
                        call.resolve(["status": "unverified"])
                    }
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                case .pending:
                    call.resolve(["status": "pending"])
                @unknown default:
                    call.resolve(["status": "unknown"])
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    private func entitlements() async -> [[String: Any]] {
        var out: [[String: Any]] = []
        for await r in Transaction.currentEntitlements {
            if case .verified(let t) = r { out.append(SogniKjopPlugin.info(t, jws: r.jwsRepresentation)) }
        }
        return out
    }

    @objc func current(_ call: CAPPluginCall) {
        Task {
            let items = await self.entitlements()
            call.resolve(["items": items])
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do { try await AppStore.sync() } catch { call.reject(error.localizedDescription); return }
            let items = await self.entitlements()
            call.resolve(["items": items])
        }
    }

    @objc func manage(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else {
                call.reject("no_scene"); return
            }
            do {
                try await AppStore.showManageSubscriptions(in: scene)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
