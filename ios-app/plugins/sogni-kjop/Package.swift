// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "SogniKjop",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "SogniKjop", targets: ["SogniKjopPlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "7.0.0")
    ],
    targets: [
        .target(
            name: "SogniKjopPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm")
            ],
            path: "ios/Sources/SogniKjopPlugin")
    ]
)
