import XCTest

final class KstatUITests: XCTestCase {
    @MainActor
    func testTablet() throws {
        continueAfterFailure = false
        let device = XCUIDevice.shared
        let tablet = XCUIApplication(bundleIdentifier: "app.kstat.biostatistics")
        tablet.launch()
        let web = tablet.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 28))
        let rotate: (UIDeviceOrientation, Bool) -> Void = { direction, isWide in
            device.orientation = direction
            let check = NSPredicate { value, _ in
                guard let view = value as? XCUIElement, view.exists else { return false }
                let s = view.frame.size
                return s.width > 100 && s.height > 100 && (s.width > s.height) == isWide
            }
            let expectation = XCTNSPredicateExpectation(predicate: check, object: web)
            let result = XCTWaiter().wait(for: [expectation], timeout: 20)
            print("KSTAT_WINDOW", device.orientation.rawValue, web.frame.width, web.frame.height)
            XCTAssertEqual(result, .completed)
        }
        func snap(_ name: String) {
            let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            shot.name = name
            shot.lifetime = .keepAlways
            add(shot)
        }
        rotate(.landscapeLeft,true)
        let byLabel: (String) -> XCUIElement = { s in
            web.descendants(matching:.button).matching(NSPredicate(format:"label BEGINSWITH %@",s)).firstMatch
        }
        let slides = byLabel("原课件")
        XCTAssertTrue(slides.waitForExistence(timeout: 16))
        snap("landscape")
        slides.tap()
        let close = byLabel("关闭")
        XCTAssertTrue(close.waitForExistence(timeout: 10))
        XCTAssertTrue(byLabel("放大").waitForExistence(timeout: 10))
        byLabel("放大").tap()
        byLabel("缩小").tap()
        snap("landscape-reader")
        close.tap()
        XCTAssertTrue(byLabel("知识讲解").waitForExistence(timeout: 10))
        byLabel("知识讲解").tap()
        XCTAssertTrue(web.staticTexts.count > 0)
        snap("landscape-lesson")
        rotate(.portrait,false)
        snap("portrait")
    }
}
