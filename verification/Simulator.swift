// Compiled into a disposable debug simulator build only.
#if DEBUG && targetEnvironment(simulator)
import WebKit
import UIKit
extension CourseView.Coordinator {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let step = ProcessInfo.processInfo.arguments.first(where: { $0.hasPrefix("--verify-") }) else { return }
        let stage = String(step.dropFirst("--verify-".count))
        guard ["first", "resume", "slides", "portrait", "design", "review", "fit", "quiz", "cycle"].contains(stage) else { return }
        let landscape = stage != "portrait"
        let scene = webView.window?.windowScene
        scene?.requestGeometryUpdate(.iOS(interfaceOrientations: landscape ? .landscapeRight : .portrait)) { _ in }
        let directory = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let output = directory.appendingPathComponent("Kstat-\(stage).txt")
        let script = #"""
        const one = s => document.querySelector(s)
        const delay = t => new Promise(ok=>setTimeout(ok,t))
        async function wait(pred, msg) {
            for (let n = 0; n < 100; ++n) {
                if(pred())return
                await delay(75)
            }
            throw Error(msg + ' · ' + document.body.innerText.slice(-140))
        }
        const check = (v,m)=>{ if(!v)throw Error(m) }
        await wait(()=>one('h1'), '启动失败')
        await delay(500)
        const click = s => { const b=one(s);check(b, s);b.click() }
        const href=async(str,selector) => {
            location.hash='#/'+str
            await delay(150)
            await wait(()=>one(selector),str)
        }
        const read = async () => {
            await delay(220)
            return JSON.parse(await window.webkit.messageHandlers.kstat.postMessage({task:'load',payload:''}))
        }
        if (stage==='first') {
            check(location.hash.includes('C01-U01'), '初始页')
            await href("C02-U09/1",'.katex')
            click('button[aria-label=收藏本节]')
            await wait(()=>one('button[aria-label=收藏本节]').getAttribute('aria-pressed')==='true','收藏')
            await href('C02-U09/3','.choices')
            click('.choices button')
            await delay(80)
            click('.quiz button[type=submit]')
            await wait(()=>one('.feedback'), '答题反馈')
            const p=await read()
            check(p.saved.includes('C02-U09') && p.responses['C02-U09/q0']?.tries===1, '进度没有落盘')
        }
        const verified=[]
        const cycle=stage==='cycle'
        if (stage==='resume'||cycle) {
            check(location.hash==='#/C02-U09/3','未恢复学习位置 '+location.hash)
            check(one('.feedback') && one('button[aria-label=收藏本节]').getAttribute('aria-pressed')==='true','答题或书签丢失')
            verified.push('resume')
        }
        if (stage==='slides'||cycle) {
            await href("C03-U13/0",'.experiment')
            click('button.source-trigger')
            await wait(()=>one('.scan img')?.naturalWidth>1000, '原页')
            const before=one('.scan img').src
            click('button[aria-label=下一页]')
            await wait(()=>one('.scan img')?.naturalWidth>1000 && before!==one('.scan img').src,'翻页')
            await delay(160)
            check(one('.slide').scrollHeight<=one('.slide').clientHeight+2,'默认缩放未适配')
            const size=one('.scan img').getBoundingClientRect().width
            click('button[aria-label=放大]')
            await delay(130)
            check(one('.scan img').getBoundingClientRect().width>size*1.2,'放大')
            click('button[aria-label=缩小]')
            await delay(120)
            check(Math.abs(one('.scan img').getBoundingClientRect().width-size)<2,'缩小')
            verified.push('slides')
            if(cycle){click('dialog button[aria-label=关闭]');await delay(150)}
        }
        if(stage==='portrait')await href('C03-U13/0','.plot')
        if(stage==='design'||cycle){
            await href('C14-U08/0','[data-board]')
            click('[data-plot="0"]')
            await delay(100)
            click('[data-plot="1"]')
            await wait(()=>one('.balance.invalid'), '拉丁方未报错')
            verified.push('latin')
        }
        if(stage==='review'||cycle){
            if(one("button[aria-label=课程目录][aria-expanded=false]")){click("button[aria-label=课程目录]");await delay(150)}
            const btn=[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="重点复习")
            check(btn,"重点复习按钮");btn.click();await wait(()=>document.querySelectorAll(".focus-item").length===64,"红蓝重点数")
            verified.push('review')
            if(cycle){
                click('dialog button[aria-label=关闭]');await delay(150)
                if(one('button[aria-label=收起目录]')?.getBoundingClientRect().width)click('button[aria-label=收起目录]')
            }
        }
        if(stage==='fit')await href('C10-U06/0','.plot')
        if(stage==='quiz')await href('C02-U04/3/2','.question-plot')
        if(cycle){
            await href('C10-U06/0','.plot');verified.push('regression')
            await href('C02-U04/3/2','.question-plot');verified.push('quiz')
            await href('C03-U13/0','.plot')
        }
        await delay(280)
        const box=one('.scroll')
        check(box.scrollWidth<=box.clientWidth+3,'横向溢出')
        check(!document.body.innerText.includes('未能保存'),'进度持久化')
        return JSON.stringify({stage,width:innerWidth,height:innerHeight,heading:one("h1").innerText,local:one('.offline-state')?.textContent,verified})
        """#
        webView.callAsyncJavaScript(script, arguments: ["stage":stage], in: nil, in: .page) { result in
            let text: String
            switch result {
            case .success(let value): text = String(describing:value)
            case .failure(let error): text = "FAIL " + String(describing:error)
            }
            try? text.write(to: output, atomically: true, encoding: .utf8)
        }
    }
}
#endif
