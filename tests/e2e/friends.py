# 계정·친구 화면을 가짜 서버로 확인한다(실제 서버와 로그인은 확인하지 못함)
import sys
from harness import Env
from pang import ck,shot
import pang
FAKE="""window.__log=[];window.ACCOUNT=(()=>{const P=(id,n)=>({publicId:id,nickname:n,fruit:2,level:3}),S={friends:[{...P('FP-11112222','<img src=x onerror=window.__x=1>'),presence:'online'}],incoming:[P('FP-33334444','새친구')],outgoing:[],blocked:[],couple:null,coupleIncoming:[],coupleOutgoing:[]};const ok=(d=null)=>Promise.resolve({ok:true,data:d,error:null});const o={ready:true,me:()=>ok({...P('FP-72849163','나나'),wins:0,rewards:{},pendingImports:0}),importGuest:()=>ok({status:'conflict',importId:'i1'}),saveDiscoveries:(x)=>(__log.push(['disc',x]),ok()),setPresence:()=>ok(),friends:()=>ok(S),invites:()=>ok([{from:P('FP-11112222','단짝이'),roomCode:'ABC234'}]),search:(q)=>ok(/7777/.test(q)?P('FP-77778888','찾은이'):null),accept:(id)=>(S.friends.push({...S.incoming.pop(),presence:'offline'}),ok()),remove:(id)=>(S.friends=S.friends.filter(f=>f.publicId!==id),__log.push(['remove',id]),ok()),request:(id)=>(__log.push(['request',id]),Promise.resolve({ok:false,data:{},error:'이미 친구예요'})),resolveImport:(i,c)=>(__log.push(['resolve',c]),ok()),coupleRequest:(id)=>(__log.push(['couple',id]),ok()),updateProfile:()=>ok()};return o})();"""
with Env() as E:
    q=E.page(h=844,scale=2);q.route('**/js/account.js',lambda r:r.fulfill(body=FAKE,content_type='text/javascript'));q.goto('http://localhost:8123/');q.click('#chip');q.wait_for_selector('#acList .ps')
    q.locator('#pfAcc').scroll_into_view_if_needed();q.wait_for_timeout(300);q.screenshot(path=pang.OUT+'friends.jpg',type='jpeg',full_page=True)
    ck('공개 ID 표시',q.inner_text('#pfId')=='FP-72849163');ck('친구 이름의 코드가 실행되지 않음',not q.evaluate('window.__x') and '<img' in q.inner_text('#acList'))
    ck('기록이 두 개면 물어봄',q.is_visible('#acAsk'));q.click('[data-a=server]');q.wait_for_timeout(200);ck('고르면 닫힘',not q.is_visible('#acAsk') and ['resolve','server'] in q.evaluate('__log'))
    q.click('[data-a=accept]');q.wait_for_timeout(300);ck('신청 수락',q.locator('[data-a=remove]').count()==2)
    b=q.locator('[data-a=remove]').first;b.click();ck('끊기는 한 번 더 확인','정말' in b.inner_text() and not any(x[0]=='remove' for x in q.evaluate('__log')));b.click();q.wait_for_timeout(300);ck('두 번 누르면 끊김',['remove','FP-11112222'] in q.evaluate('__log'))
    q.fill('#acFind','fp 7777 8888');q.click('[data-a=find]');q.wait_for_selector('#acFound .ps');q.click('[data-a=request]');q.wait_for_timeout(200);ck('찾기와 신청, 실패 이유 표시',q.inner_text('#acMsg')=='이미 친구예요')
    n=E.page(h=844);n.goto('http://localhost:8123/');n.click('#chip');n.wait_for_timeout(300);ck('서버가 없으면 로그인과 친구 화면이 아예 없음',not n.is_visible('#pfAcc') and '임시' in n.inner_text('#pfId') and 'FP-' not in n.inner_text('#profile'))
    ck('자바스크립트 오류 없음',not E.errs,E.errs[:3])
sys.exit(pang.bad>0)
