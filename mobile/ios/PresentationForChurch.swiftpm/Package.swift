// swift-tools-version: 5.8
// App iPad/iPhone mở bằng Swift Playgrounds hoặc Xcode. www.pack do `node mobile/build-ios.mjs` tạo ra, không commit.
import PackageDescription
import AppleProductTypes

let package = Package(
    name: "PresentationForChurch",
    platforms: [.iOS("16.4")],
    products: [
        .iOSApplication(
            name: "PresentationForChurch",
            targets: ["AppModule"],
            bundleIdentifier: "com.church.presentation.ios",
            teamIdentifier: "",
            displayVersion: "3.6.0",
            bundleVersion: "1",
            appIcon: .asset("AppIcon"),
            accentColor: .presetColor(.indigo),
            supportedDeviceFamilies: [.pad, .phone],
            supportedInterfaceOrientations: [.landscapeRight, .landscapeLeft],
            capabilities: [
                .localNetwork(purposeString: "Gửi phụ đề tới OBS trên máy tính cùng mạng Wi-Fi.", bonjourServiceTypes: nil)
            ],
            additionalInfoPlistContentFilePath: "AppInfo.plist"
        )
    ],
    targets: [
        .executableTarget(
            name: "AppModule",
            path: ".",
            exclude: ["AppInfo.plist"],
            resources: [.copy("www.pack")]
        )
    ]
)
