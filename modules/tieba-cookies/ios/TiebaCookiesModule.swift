import ExpoModulesCore
import Foundation
import WebKit

public class TiebaCookiesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TiebaCookies")

    AsyncFunction("getBaiduCookiesAsync") { (promise: Promise) in
      DispatchQueue.main.async {
        let store = WKWebsiteDataStore.default().httpCookieStore
        store.getAllCookies { wkCookies in
          let sharedCookies = HTTPCookieStorage.shared.cookies ?? []
          let allCookies = wkCookies + sharedCookies

          var bduss = ""
          var stoken = ""
          var stokenFromTieba = false
          var baiduid = ""
          var count = 0

          for cookie in allCookies {
            let domain = cookie.domain.lowercased()
            let isBaidu = domain == "baidu.com" || domain.hasSuffix(".baidu.com")
            if !isBaidu { continue }
            count += 1

            let name = cookie.name
            let value = cookie.value.trimmingCharacters(in: .whitespacesAndNewlines)
            if value.isEmpty { continue }

            if name == "BDUSS" {
              if bduss.isEmpty || domain.contains("tieba") || domain == ".baidu.com" {
                bduss = value
              }
            } else if name == "STOKEN" {
              let isTieba = domain.contains("tieba")
              if stoken.isEmpty || (isTieba && !stokenFromTieba) {
                stoken = value
                stokenFromTieba = isTieba
              }
            } else if name == "BAIDUID" && baiduid.isEmpty {
              baiduid = value
            }
          }

          promise.resolve([
            "bduss": bduss,
            "stoken": stoken,
            "baiduid": baiduid,
            "cookieCount": count,
          ])
        }
      }
    }
  }
}
