// Lõi luật: không đụng giao diện. Mọi trạng thái là JSON, ngẫu nhiên có seed.
(function(root){
const TYPE={don:'Đòn',the:'Thế',an:'Ấn',vat:'Vật',tb:'Trang bị'};
const RAR=['Thường','Khá','Hiếm','Sử thi','Huyền thoại','Đặc biệt']; // trắng, lục, lam, tím, vàng, xám
const PROP={re:'Rễ',sang:'Ánh sáng',bong:'Bóng',suong:'Sương'};
const VAL=[[0,1,2,4],[0,2,4,7],[0,3,7,12],[0,5,10,16],[0,20],[0,0]],FULL=[4,7,12,16,20,0];
const c=(n,t,r,p,v,d)=>({n,t,r,p,v,d});
const CARDS={
chem:c('Chém','don',0,'','4','Gây 4'),do:c('Đỡ','the',0,'','6','Chặn 6'),phan0:c('Phản đòn','the',0,'','3','Chặn 3, gây 2'),tap:c('Tập trung','the',0,'','+4','Đòn kế tiếp gây thêm 4'),socuu:c('Sơ cứu','vat',0,'','+3','Hồi 3 máu, một lần mỗi trận'),
kinh:c('Mảnh kính sắc','don',0,'sang','7','Gây 7'),duoc:c('Đuốc tàn','don',1,'sang','6','Thêm 3 nếu địch ẩn mình'),gai:c('Gai leo','don',0,'re','5','Giảm 2 đòn địch'),meo:c('Móng mèo đêm','don',1,'bong','4×2','Đánh hai lần'),dinh:c('Đinh ray gỉ','don',0,'bong','9','Tự mất 1 máu'),lanh:c('Hơi lạnh','don',0,'suong','6','Không động giấc mơ'),
nanh:c('Nanh thú bóng','don',2,'bong','11','Gây 11'),rex:c('Rễ xuyên đá','don',2,'re','9','Xuyên ẩn mình'),den:c('Tia đèn biển','don',2,'sang','8','Thấy trước hai lượt'),luoi:c('Lưỡi sương','don',2,'suong','6','Thêm 6 nếu chưa mất máu'),tim:c('Trái tim rừng','don',4,'re','20','Hồi 10 máu'),nhat:c('Nhật thực','don',4,'bong','16','Địch mất lượt này'),
leo:c('Dây leo quấn','the',0,'re','−5','Giảm 5 đòn địch, gây 2'),cua:c('Mảnh cửa sắt','the',0,'bong','9','Chặn 9'),man:c('Màn sương','the',0,'suong','6','Chặn 6, không động giấc mơ'),guong:c('Gương vỡ','the',1,'sang','4','Chặn 4, gây 4'),lui:c('Bước lùi','the',0,'suong','3','Chặn 3, một thẻ cơ bản hết nghỉ'),
phan:c('Phấn hoa ngủ','the',3,'suong','','Địch mất lượt này'),vong:c('Vòng rễ','the',2,'re','12','Chặn 12'),toi:c('Bóng của tôi','the',3,'bong','×2','Đòn kế tiếp đánh hai lần'),ngung:c('Khoảnh khắc ngừng','the',4,'sang','+2','Thêm 2 nhịp lượt này'),
areu:c('Ấn rêu','an',1,'re','+1','Cuối mỗi lượt hồi 1 máu'),adom:c('Ấn đom đóm','an',1,'sang','+2','Đòn đầu mỗi lượt gây thêm 2'),atrang:c('Ấn trăng khuyết','an',2,'suong','+3','Mỗi lá Thế chặn thêm 3'),abong:c('Ấn bóng đôi','an',3,'bong','+4','Trúng điểm yếu gây thêm 4'),avong:c('Ấn vòng năm','an',2,'re','','Mỗi lượt một thẻ cơ bản khỏi nghỉ'),amat:c('Ấn mặt trời cũ','an',4,'sang','','Mọi Đòn đều trúng điểm yếu'),
reu:c('Rêu chữa lành','vat',0,'re','+5','Hồi 5 máu'),keo:c('Kẹo tuổi thơ','vat',0,'sang','+3','Hồi 3 máu, giấc mơ +3'),muc:c('Lọ mực đêm','vat',0,'bong','+2','Đòn kế tiếp có tính Bóng'),chuong:c('Chuông gió','vat',0,'suong','+6','Giấc mơ ổn định thêm 6'),loi:c('Lõi warp nứt','vat',2,'suong','','Ngoài trận: tới một khu còn mở'),phao:c('Pháo hiệu','vat',3,'','','Về ngay, chỉ mang 1 lá khác'),trong:c('Thẻ trống','vat',5,'','','Phong ấn sinh vật đã yếu'),
tkinh:c('Lưỡi kính','tb',1,'sang','','Chém mang tính Ánh sáng'),tgang:c('Găng rễ','tb',2,'re','5','Phản đòn gây 5, mang tính Rễ'),treu:c('Áo rêu','tb',1,'re','+1','Đỡ còn hồi 1 máu'),tchoang:c('Áo choàng bóng','tb',3,'bong','','Đòn đầu trúng bạn mỗi trận vô hiệu'),tsuong:c('Giày sương','tb',1,'suong','−3','Nán lại chỉ tốn 3'),tray:c('Giày đường ray','tb',2,'bong','','Thấy lối dẫn tới thẻ hiếm'),
scho:c('Chó rễ cây','don',3,'re','8','Hồi 2 máu'),sbuom:c('Bầy bướm báo tử','an',3,'suong','3','Cuối mỗi lượt gây 3'),sgac:c('Người gác rỗng','the',3,'bong','9','Chặn 9, gây 5'),stre:c('Đứa trẻ sương','the',3,'suong','','Tránh hẳn đòn sắp tới'),
hoso:c('Hồ sơ nhàu nát','vat',5,'','','Vật nhiệm vụ, chiếm một ô'),
// thẻ chỉ có được bằng cách ghép
vanhoa:c('Vạn hoa kính','don',2,'sang','5×3','Đánh ba lần'),khiendinh:c('Khiên đinh','the',2,'bong','12','Chặn 12, gây 6'),longgai:c('Lồng gai','the',2,'re','−8','Giảm 8 đòn địch, gây 6'),dendom:c('Đèn đom đóm','an',2,'sang','+2','Mọi Đòn gây thêm 2'),banh:c('Bánh rêu','vat',2,'re','+10','Hồi 10 máu, giấc mơ +4'),khucru:c('Khúc ru gió','vat',2,'suong','+14','Giấc mơ ổn định thêm 14'),giaygio:c('Giày gió','tb',2,'suong','−2','Mọi lối đi chỉ tốn 2'),
suonggia:c('Sương giá','the',3,'suong','','Địch mất lượt này, gây 5'),meomuc:c('Mèo mực','don',3,'bong','6×2','Đánh hai lần, tránh đòn sắp tới'),aorung:c('Áo rừng','tb',3,'re','+2','Đỡ còn hồi 2 máu'),kiemlua:c('Kiếm lửa','tb',3,'sang','7','Chém gây 7, mang tính Ánh sáng'),hamden:c('Hàm bóng đêm','don',3,'bong','16','Gây 16'),
mattroi:c('Mặt trời kính','don',4,'sang','9×3','Đánh ba lần'),gainam:c('Vòng gai trăm năm','an',4,'re','4','Mỗi lượt chặn 4, gây 4')};
// công thức: A + B = C, cả hai lá đều mất
const RECIPES=[['kinh','guong','vanhoa'],['dinh','cua','khiendinh'],['gai','leo','longgai'],['duoc','adom','dendom'],['reu','keo','banh'],['chuong','lui','khucru'],['tsuong','lui','giaygio'],['lanh','man','suonggia'],['meo','muc','meomuc'],['treu','areu','aorung'],['tkinh','duoc','kiemlua'],['nanh','toi','hamden'],['vanhoa','den','mattroi'],['longgai','vong','gainam']];
const CRAFT=RECIPES.map(x=>x[2]);const recipe=(a,b)=>{const x=RECIPES.find(([p,q])=>p===a&&q===b||p===b&&q===a);return x?x[2]:null};
const BASIC=['chem','do','phan0','tap','socuu'];
const LOOT=Object.keys(CARDS).filter(k=>!BASIC.includes(k)&&!/^s(cho|buom|gac|tre)$/.test(k)&&k!=='hoso'&&!CRAFT.includes(k));
const ZONES=[
{n:'Bệnh viện',adj:[1,4],s:['Sảnh chờ','Dãy giường trống','Phòng mổ phủ rêu'],pool:'reu keo lui man areu treu guong phan luoi phao tim'.split(' '),f:'Nhiều thẻ hồi máu. Điểm dừng thứ ba luôn có sinh vật.'},
{n:'Quảng trường',adj:[0,2,5],s:['Đài phun cạn','Bậc thềm đá','Hàng cột đổ'],pool:'kinh dinh cua keo adom guong nanh toi tsuong tkinh chuong amat'.split(' '),f:'Điểm đến. Điểm dừng đầu tiên luôn an toàn.'},
{n:'Thư viện',adj:[1,3,6],s:['Phòng đọc','Kệ sách nghiêng','Hầm lưu trữ'],pool:'muc guong duoc adom trong den abong atrang phan ngung lanh'.split(' '),f:'Có mảnh truyện. Dấu hiệu ở đây luôn nói thật.'},
{n:'Đài quan sát',adj:[2,7],gate:'Cổng Đông',s:['Lối lên đồi','Vòm kính','Bệ kính thiên văn'],pool:'duoc kinh guong chuong den atrang loi amat keo tkinh nhat toi'.split(' '),f:'Cổng Đông. Thấy trước hai khu sắp đóng.'},
{n:'Ga tàu ngầm',adj:[0,5],gate:'Cổng Tây',s:['Sân ga ngập nước','Toa tàu mở cửa','Đường hầm'],pool:'dinh cua meo lanh loi tray nanh nhat phao man'.split(' '),f:'Cổng Tây. Nán lại tốn gấp đôi.'},
{n:'Khu nhà ở',adj:[1,4,6],s:['Sân phơi','Hành lang tầng ba','Căn bếp còn ấm'],pool:'cua keo lui treu tsuong chuong vong tchoang avong ngung reu'.split(' '),f:'Có thể ẩn nấp một lần: hồi 2 máu, giấc mơ +5.'},
{n:'Chợ cũ',adj:[2,5,7],s:['Dãy sạp trống','Hàng đèn lồng','Kho hàng'],pool:'dinh meo kinh duoc muc trong nanh toi tgang abong phao'.split(' '),f:'Đổi một thẻ lấy một trong hai lá cùng độ hiếm.'},
{n:'Nhà kính',adj:[3,6],s:['Cửa kính vỡ','Luống hoa sáng','Cây mẹ'],pool:'gai leo reu areu rex vong avong tgang tim phan luoi'.split(' '),f:'Dễ ra thẻ hiếm. Luôn có sinh vật canh giữ.'}];
// a: tấn công, w: lấy đà, h: ẩn mình, r: bỏ trốn
const FOES={
cho:{n:'Chó rễ cây',hp:18,weak:'bong',pat:[['a',5],['a',7]],seal:'scho',d:'Hung dữ. Rình sẵn, đánh khi bạn chạm vào đồ.'},
buom:{n:'Bầy bướm báo tử',hp:20,weak:'re',pat:[['a',3],['a',5],['a',7],['h',0]],seal:'sbuom',d:'Tò mò. Ở lại lâu chúng sẽ vây lấy bạn.'},
gac:{n:'Người gác rỗng',hp:24,weak:'sang',pat:[['w',0],['a',11]],cut:5,seal:'sgac',d:'Chỉ đánh khi bạn lấy đồ nó canh.'},
tre:{n:'Đứa trẻ sương',hp:10,weak:'suong',pat:[['h',0],['h',0],['h',0],['r',0]],seal:'stre',d:'Nhút nhát, không đánh trả. Bỏ trốn sau 3 lượt.'},
san:{n:'Kẻ săn đuổi',hp:40,weak:'?',pat:[['a',7],['w',0],['a',12]],cut:6,d:'Bám theo bạn khi giấc mơ rạn nứt.'},
song:{n:'Giấc mơ trào tới',hp:1,weak:'',pat:[['a',5]],d:'Giữ vị trí cho tới khi cổng mở.'}};
const MUT={hoi:'Hồi 2 máu mỗi lượt',doi:'Điểm yếu đã đổi',nhanh:'Đánh trước'};
const GSTORY={3:['Bên kia cổng, có ai đó đọc to một danh sách: tên người, tên phố, tên những con vật. Giọng đọc dừng lại ở tên bạn.','Trên ống kính thiên văn có dòng mực: “Đêm nay đóng thêm hai khu. Phải giữ cho nó ngủ.”','Người canh đài không giam giấc mơ. Họ ru nó ngủ từng khu một, để thành phố khỏi tỉnh dậy và quên hết.'],4:['Cổng Tây mở ra mùi sắt gỉ và tiếng còi tàu. Có người vẫy tay trên sân ga, nhưng bạn không nhìn rõ mặt.','Trong túi áo bạn có một vé tàu. Ga đi là thành phố này. Ga đến bị gạch đi, rồi viết lại bằng nét chữ của bạn.','Người trên sân ga gọi bạn bằng một cái tên khác. Lần này, bạn quay lại.']};
const STORY=['Trên bìa sách là tên một người. Bạn chắc mình từng đọc to cái tên ấy cho ai đó nghe.','Bức ảnh chụp quảng trường đông người. Không ai trong ảnh có bóng.','“Chúng tôi không nhốt chúng lại. Chúng tôi cất chúng đi, để còn có người nhớ.”','Một vé tàu khứ hồi. Ngày về để trống.','Ai đó đã vẽ bạn, áo đỏ, đứng trước cổng. Nét mực đã rất cũ.'];
// ---- tiện ích
function rnd(S){let t=S.rng=(S.rng+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const pick=(S,a)=>a[Math.floor(rnd(S)*a.length)];
const band=S=>S.stab>=70?0:S.stab>=40?1:S.stab>=15?2:3;
const uses=k=>{const x=CARDS[k];return x.t==='vat'||x.r>=4?1:3};
const mk=(S,k,u)=>({id:++S.nid,k,u:u||uses(k),m:''});
const val=x=>{const r=CARDS[x.k].r;return uses(x.k)===1?(x.u>0?FULL[r]:0):VAL[r][Math.min(x.u,3)]||0};
const props=x=>[CARDS[x.k].p].filter(Boolean);
const say=(S,t,k)=>{S.log.push({t,k});if(S.log.length>60)S.log.shift()};
const fx=(S,t,o)=>S.fx.push(Object.assign({t},o));
const heal=(S,n)=>{const a=Math.min(n,S.max-S.hp);S.hp+=a;if(a)fx(S,'heal',{n:a})};
function shift(S,n){const b=band(S);S.stab=Math.max(0,Math.min(100,S.stab+n));const b2=band(S);if(b2>b)fx(S,'band',{n:b2});thresholds(S)}
function reach(S,from,ban){const q=[from],d={[from]:0};while(q.length){const z=q.shift();for(const y of ZONES[z].adj)if(!S.closed.includes(y)&&y!==ban&&d[y]==null){d[y]=d[z]+1;q.push(y)}}return d}
const gates=S=>[3,4].filter(z=>z!==S.gateDown&&!S.closed.includes(z));
function gateDist(S,z){const d=reach(S,z);return Math.min(...gates(S).map(g=>d[g]==null?99:d[g]))}
function canClose(S,z){if(z===S.zone||gates(S).length===1&&gates(S)[0]===z||S.closed.includes(z))return false;const g=gates(S).filter(x=>x!==z);if(!g.length||!g.some(x=>x===S.zone||reach(S,S.zone,z)[x]!=null))return false;if(!ZONES[S.zone].adj.some(y=>y!==z&&!S.closed.includes(y)))return false;return true}
function nextClose(S){return S.queue.find(z=>canClose(S,z))}
function thresholds(S){
 for(const T of[60,45,30]){
  if(S.stab<=T+10&&!S.done['w'+T]){S.done['w'+T]=1;const z=nextClose(S);if(z!=null){S.warn=z;say(S,ZONES[z].n+' sắp chìm.','warn')}}
  if(S.stab<=T&&!S.done['c'+T]){S.done['c'+T]=1;let z=S.warn!=null&&canClose(S,S.warn)?S.warn:nextClose(S);if(z!=null){S.closed.push(z);say(S,ZONES[z].n+' đã chìm vào giấc mơ.','warn');fx(S,'close',{z})}S.warn=null}}
 if(S.stab<=39&&!S.hunter){S.hunter={d:3,hp:FOES.san.hp};say(S,'Có thứ gì đó vừa nhận ra bạn.','warn')}
 if(S.stab<=30&&S.gateDown==null){const all=gates(S),dd=reach(S,S.zone);const g=all.filter(z=>z!==S.zone&&all.some(y=>y!==z&&dd[y]!=null));if(all.length>1&&g.length){S.gateDown=pick(S,g);say(S,ZONES[S.gateDown].gate+' đã tắt.','warn')}else S.gateDown=-1}
 if(S.stab<=0&&!S.done.end){S.done.end=1;say(S,'Giấc mơ đang sụp. Chạy tới cổng!','warn')}
 // lối vừa đóng thì đổi lối
 if(S.routes&&S.phase==='explore'&&S.routes.length){S.routes=S.routes.filter(r=>r.deep||!S.closed.includes(r.to));if(!S.routes.some(r=>!r.deep))makeRoutes(S)}}
// tỷ lệ theo mức ổn định: trắng, lục, lam, tím, vàng
const ODDS=[[58,30,9,2.5,.5],[42,32,18,6.5,1.5],[26,30,28,12,4],[15,25,33,19,8]];
const draw=S=>{let q=rnd(S)*100;const o=ODDS[band(S)];for(let i=0;i<5;i++){q-=o[i];if(q<0)return i}return 0};
function roll(S,z,bonus){let r=draw(S);if(z===7&&rnd(S)<.35)r=Math.max(r,draw(S));if(bonus&&rnd(S)<bonus*2)r=Math.max(r,draw(S),bonus>.4?1:0);const pool=ZONES[z].pool;for(let i=0;i<5;i++)for(const q of i?[r-i,r+i]:[r]){const a=pool.filter(k=>CARDS[k].r===q);if(a.length)return pick(S,a)}return pool[0]}
function newRun(o){const S={rng:(o.seed||1)|0,nid:0,seed:o.seed||1,hp:20,max:20,stab:100,zone:1,stop:0,count:{},deep:0,seen:[1],closed:[],warn:null,gateDown:null,done:{},hunter:null,bag:[],eq:null,items:[],foe:null,trace:null,searched:0,picked:0,acts:0,obs:false,hid:false,traded:false,routes:[],ev:null,f:null,phase:'explore',log:[],fx:[],turns:0,mission:o.mission||'khaosat',mdone:false,story:[],stat:{fights:0,seal:0,kill:0,burn:0,merge:0,used:0},picks:{}};
 S.queue=[0,1,2,5,6,7,3,4];for(let i=5;i>0;i--){const j=Math.floor(rnd(S)*(i+1));[S.queue[i],S.queue[j]]=[S.queue[j],S.queue[i]]}
 S.wk=pick(S,Object.keys(PROP));
 if(o.carry){const x=mk(S,o.carry.k,o.carry.u);x.own=1;if(CARDS[x.k].t==='tb')S.eq=x;else S.bag.push(x)}
 S.bag.push(mk(S,'trong'));arrive(S,{to:1,safe:1});S.fx=[];return S}
function arrive(S,r){
 S.items=[];S.foe=null;S.trace=null;S.searched=0;S.acts=0;S.free=1;S.obs=false;S.ev=null;S.f=null;S.phase='explore';
 const z=S.zone;S.count[z]=(S.count[z]||0)+1;S.stop=Math.min(2,S.count[z]-1);const b=band(S);
 const n=2+(rnd(S)<.45?1:0)+(r.kind==='quy'?1:0);for(let i=0;i<n;i++)S.items.push(mk(S,roll(S,z,r.kind==='quy'?.45:0)));
 if(z===7&&S.mission==='hoso'&&!S.done.hoso){S.done.hoso=1;S.items[0]=mk(S,'hoso')}
 if(rnd(S)<.13&&!S.items.some(x=>x.k==='trong'))S.items.push(mk(S,'trong'));
 if(z===2&&S.count[z]===1&&S.story.length<5){const i=Math.floor(rnd(S)*STORY.length);S.story.push(i);say(S,STORY[i],'story')}
 if(S.hunter&&S.hunter.d<=0){S.foe={k:'san'};return startFight(S,'san',true)}
 const must=z===7||(z===0&&S.count[z]>=3);
 if(!r.safe&&(must||r.kind==='vat'||(r.kind!=='event'&&rnd(S)<[.40,.50,.58,.65][b]))){const k=z===7&&rnd(S)<.5?'gac':pick(S,b?['cho','buom','gac','tre','cho']:['cho','buom','tre','gac']);if(k==='cho')S.trace='cho';else S.foe={k}}
 else if(!r.safe&&(r.kind==='event'||rnd(S)<[.10,.25,.40,.60][b]))openEvent(S);
 makeRoutes(S)}
const EVENTS={
tre:{n:'Đứa trẻ bên đường',d:'Một đứa trẻ chìa tay xin lá quý nhất của bạn. Nó nói nó biết đường tắt.',o:[['Cho nó lá quý nhất','Đi thẳng tới cổng'],['Lắc đầu','Nó tan vào sương']]},
guong:{n:'Vũng nước như gương',d:'Dưới mặt nước có một lá thẻ. Nước lạnh đến buốt tay.',o:[['Thò tay lấy','Mất 3 máu, được 1 thẻ hiếm'],['Bỏ qua','Không có gì xảy ra']]},
tau:{n:'Toa tàu không người lái',d:'Cửa mở, đèn sáng. Bảng điện chỉ ghi một chữ: “về”.',o:[['Bước lên','Tới một khu khác, giấc mơ không đổi'],['Đứng lại','Tàu chạy mất']]},
tu:{n:'Tủ ký ức',d:'Hai ngăn kéo hé mở. Cả căn phòng nín thở.',o:[['Mở cả hai','Được 2 thẻ hiếm, giấc mơ −12'],['Đóng lại','Giấc mơ +4']]},
ru:{n:'Tiếng ru',d:'Có người đang hát. Giọng rất quen.',o:[['Ngồi nghe','Hồi 5 máu, giấc mơ −5'],['Hát theo','Giấc mơ +7']]}};
function openEvent(S){let k=pick(S,Object.keys(EVENTS));if(k==='tre'&&!S.bag.some(x=>val(x)>0))k='ru';S.ev={k};S.phase='event'}
function makeRoutes(S){
 const z=S.zone,d=n=>gateDist(S,n);let nb=ZONES[z].adj.filter(y=>!S.closed.includes(y)).sort((a,b)=>d(a)-d(b)||rnd(S)-.5);
 if(S.done.end){const best=nb.filter(y=>d(y)<d(z));if(best.length)nb=best}
 const L=[];const deep=!S.done.end&&(S.count[z]||0)<3;const max=3;
 nb.slice(0,deep?2:3).forEach(y=>L.push({to:y}));if(deep)L.push({to:z,deep:1});
 let i=0;while(L.length<max&&nb.length&&!S.done.end){const y=nb[i++%nb.length];L.push({to:y,alt:1});if(i>4)break}
 const near=nb.length&&!(ZONES[z].gate&&gates(S).includes(z))?nb[0]:null;
 let mark=rnd(S)<.27?Math.floor(rnd(S)*L.length):-1;
 L.forEach((r,j)=>{r.kind=pick(S,['','','','','event','quy']);if(S.eq&&S.eq.k==='tray'&&r.kind==='quy')r.gold=1;
  if(j===mark){r.sign=pick(S,['lap','tho','meo']);const lie=z!==2&&rnd(S)<.22;r.kind={lap:lie?'vat':'quy',tho:lie?'event':'vat',meo:'event'}[r.sign]}
  if(r.to===near&&!r.deep)r.near=1;r.cost=moveCost(S,r)});
 for(let j=L.length-1;j>0;j--){const q=Math.floor(rnd(S)*(j+1));[L[j],L[q]]=[L[q],L[j]]}
 S.routes=L}
function moveCost(S,r){if(S.eq&&S.eq.k==='giaygio')return 2;if(!r.deep)return 3;if(S.eq&&S.eq.k==='tsuong')return 3;const s=[5,8,8][Math.min(2,S.deep)];return S.zone===4?s*2:s}
function wearEq(S){if(!S.eq)return;S.eq.u--;fx(S,'crack',{id:S.eq.id});if(S.eq.u<=0){say(S,CARDS[S.eq.k].n+' đã vỡ.');S.eq=null}}
// ---- khám phá
function move(S,i){const r=S.routes[i];if(!r||S.phase!=='explore')return false;S.turns++;const pay=moveCost(S,r);
 if(r.deep)S.deep++;else{S.deep=0;if(S.eq&&/^(tsuong|tray|giaygio)$/.test(S.eq.k))wearEq(S);S.zone=r.to;if(!S.seen.includes(r.to))S.seen.push(r.to)}
 shift(S,-pay); // trừ ổn định sau khi đã sang khu mới, để khu đang tới không chìm
 if(S.hunter)S.hunter.d--;fx(S,'move',{});arrive(S,r);checkMission(S);return true}
function checkMission(S){if(S.mission==='khaosat'&&!S.mdone&&S.seen.length>=4){S.mdone=true;say(S,'Đã khảo sát đủ 3 khu.','good')}}
function disturb(S){ // trả về true nếu thành trận
 S.acts++;if(S.trace){S.foe={k:S.trace};S.trace=null;startFight(S,S.foe.k,true);return true}
 if(S.foe&&S.foe.k==='cho'){startFight(S,'cho',false);return true}
 if(S.foe&&S.foe.k==='buom'&&S.acts>=2){startFight(S,'buom',false);return true}return false}
function take(S,id){if(S.phase!=='explore')return false;const i=S.items.findIndex(x=>x.id===id);if(i<0||S.bag.length>=6)return false;const x=S.items[i];
 if(S.foe&&S.foe.k==='gac'){startFight(S,'gac',false);return true}
 if(disturb(S))return true;S.items.splice(i,1);S.bag.push(x);S.picks[x.k]=(S.picks[x.k]||0)+1;if(S.free>0)S.free--;else shift(S,-5);fx(S,'take',{id});
 if(x.k==='hoso')say(S,'Tập hồ sơ này phải được mang ra ngoài.','good');return true}
function look(S){if(S.phase!=='explore'||S.obs)return false;S.obs=true;shift(S,-1);if(S.trace){S.foe={k:S.trace,seen:1};S.trace=null;say(S,'Bạn thấy nó trước khi nó thấy bạn.','good')}else say(S,S.foe?FOES[S.foe.k].d:'Không có gì rình rập ở đây.');return true}
function search(S){if(S.phase!=='explore'||S.searched>=2)return false;if(disturb(S))return true;S.searched++;S.turns++;shift(S,S.searched===1?-5:-8);
 const n=Math.min(2,5-S.items.length);for(let i=0;i<n;i++)S.items.push(mk(S,roll(S,S.zone,.05)));S.free=(S.free||0)+1;
 if(S.searched===2&&!S.foe&&rnd(S)<1/3){const k=pick(S,['cho','buom']);S.foe={k};startFight(S,k,true)}return true}
function drop(S,id){const i=S.bag.findIndex(x=>x.id===id);if(i<0||S.phase!=='explore'||S.items.length>=6)return false;S.items.push(S.bag.splice(i,1)[0]);return true}
function wear(S,id){if(S.phase!=='explore')return false;let i=S.bag.findIndex(x=>x.id===id);if(i<0||CARDS[S.bag[i].k].t!=='tb')return false;const x=S.bag.splice(i,1)[0];if(S.eq)S.bag.push(S.eq);S.eq=x;S.routes.forEach(r=>{r.cost=moveCost(S,r);r.gold=x.k==='tray'&&r.kind==='quy'?1:0});return true}
function unwear(S){if(S.phase!=='explore'||!S.eq||S.bag.length>=6)return false;S.bag.push(S.eq);S.eq=null;S.routes.forEach(r=>{r.cost=moveCost(S,r);r.gold=0});return true}
const mergeOk=(a,b)=>!!(a&&b&&a!==b&&a.id!==b.id&&!a.b&&!b.b&&recipe(a.k,b.k));
function crafts(S){const all=[...S.bag,...S.items],o=[],seen={};all.forEach((a,i)=>all.slice(i+1).forEach(b=>{const k=recipe(a.k,b.k);if(k&&!seen[k]){seen[k]=1;o.push([a,b,k])}}));return o}
function merge(S,a,b){if(S.phase!=='explore')return false;const all=[...S.bag,...S.items],A=all.find(x=>x.id===a),B=all.find(x=>x.id===b);if(!mergeOk(A,B))return false;if(S.foe&&S.foe.k==='gac'&&[A,B].some(x=>S.items.includes(x))){startFight(S,'gac',false);return true}
 const k=recipe(A.k,B.k),x=mk(S,k),i=S.bag.findIndex(y=>y===A||y===B);if(i>=0)S.bag[i]=x;else S.items[S.items.findIndex(y=>y===A||y===B)]=x;S.bag=S.bag.filter(y=>y!==A&&y!==B);S.items=S.items.filter(y=>y!==A&&y!==B);S.crafted=(S.crafted||[]).concat(k);shift(S,-4);S.stat.merge++;fx(S,'merge',{id:x.id,k,a:A.id,b:B.id});say(S,CARDS[A.k].n+' + '+CARDS[B.k].n+' = '+CARDS[k].n,'good');return true}
function hide(S){if(S.zone!==5||S.hid||S.phase!=='explore')return false;S.hid=true;heal(S,2);shift(S,5);return true}
function trade(S,id){if(S.zone!==6||S.traded||S.phase!=='explore')return false;const i=S.bag.findIndex(x=>x.id===id);if(i<0)return false;const r=CARDS[S.bag[i].k].r;if(r>4)return false;const pool=LOOT.filter(k=>CARDS[k].r===r&&k!==S.bag[i].k);S.bag.splice(i,1);S.traded=true;const a=pick(S,pool),b=pick(S,pool.filter(k=>k!==a));S.ev={k:'doi',a:[a,b]};S.phase='event';return true}
function choose(S,i){const e=S.ev;if(!e||S.phase!=='event')return false;S.phase='explore';S.ev=null;
 const give=(k)=>{const x=mk(S,k);if(S.bag.length<6)S.bag.push(x);else S.items.push(x)};const rare=()=>pick(S,LOOT.filter(k=>CARDS[k].r===(rnd(S)<.2?3:2)));
 if(e.k==='doi'){give(e.a[i]);return true}
 if(e.k==='tre'&&i===0){const x=[...S.bag].sort((a,b)=>val(b)-val(a))[0];S.bag=S.bag.filter(y=>y!==x);const d=reach(S,S.zone),g=gates(S).filter(g=>g!==S.zone&&d[g]!=null).sort((a,b)=>(d[a]??9)-(d[b]??9))[0]??S.zone;S.zone=g;if(!S.seen.includes(g))S.seen.push(g);S.deep=0;checkMission(S);say(S,'Nó cười, và bạn đã đứng trước cổng.');arrive(S,{to:g,safe:1})}
 if(e.k==='guong'&&i===0){S.hp=Math.max(1,S.hp-3);fx(S,'hurt',{n:3});give(rare())}
 if(e.k==='tau'&&i===0){const o=ZONES.map((_,z)=>z).filter(z=>z!==S.zone&&!S.closed.includes(z)&&reach(S,z)[gates(S)[0]]!=null);if(o.length){S.zone=pick(S,o);if(!S.seen.includes(S.zone))S.seen.push(S.zone);S.deep=0;checkMission(S);arrive(S,{to:S.zone,safe:1})}}
 if(e.k==='tu'){if(i===0){S.items.push(mk(S,rare()),mk(S,rare()));S.items=S.items.slice(-5);S.free=(S.free||0)+1;shift(S,-12)}else shift(S,4)}
 if(e.k==='ru'){if(i===0){heal(S,5);shift(S,-5)}else shift(S,7)}
 return true}
function useOut(S,id,arg){const x=S.bag.find(y=>y.id===id);if(!x||S.phase!=='explore')return false;const rm=()=>{S.bag=S.bag.filter(y=>y!==x);S.stat.used++;fx(S,'break',{id})};
 if(x.k==='reu'){if(S.hp>=S.max)return false;rm();heal(S,5)}else if(x.k==='keo'){rm();heal(S,3);shift(S,3)}else if(x.k==='chuong'){rm();shift(S,6)}else if(x.k==='banh'){rm();heal(S,10);shift(S,4)}else if(x.k==='khucru'){rm();shift(S,14)}
 else if(x.k==='loi'){const z=arg;if(z==null||z===S.zone||S.closed.includes(z)||!gates(S).some(g=>reach(S,z)[g]!=null))return false;rm();S.zone=z;if(!S.seen.includes(z))S.seen.push(z);S.deep=0;checkMission(S);arrive(S,{to:z})}
 else if(x.k==='phao'){rm();finish(S,'phao')}else return false;return true}
// ---- chiến đấu
function startFight(S,k,amb){const F=FOES[k],b=band(S);let hp=k==='san'?(S.hunter?S.hunter.hp:F.hp):F.hp;const f={k,hp,max:F.hp,i:0,turn:1,beats:2,item:0,rest:[],usedB:[],block:0,focus:0,dbl:0,ink:0,red:0,skip:0,dodge:0,an:null,crack:0,did:0,hidden:0,cut:0,quiet:0,hurt:0,first:1,cs:0,peek:0,mut:[],weak:F.weak==='?'?S.wk:F.weak,drop:null,late:0};
 if(k!=='song'){S.stat.fights++;const m=['hoi','doi','nhanh'];let n=b===2?1:b===3?2:0;if(k==='tre'||k==='san')n=0;while(n-->0){const q=pick(S,m.filter(z=>!f.mut.includes(z)));f.mut.push(q)}
  if(f.mut.includes('doi'))f.weak=pick(S,Object.keys(PROP).filter(p=>p!==F.weak))}
 S.f=f;S.phase='fight';setIntent(S);fx(S,'fight',{k});
 if((amb||f.mut.includes('nhanh'))&&k!=='song'&&k!=='tre'){say(S,F.n+(amb?' lao ra trước!':' ra tay trước!'),'warn');const d=k==='gac'?5:k==='buom'?3:5;hitMe(S,d)}
 return true}
function intentAt(S,j){const f=S.f,F=FOES[f.k];return F.pat[j%F.pat.length]}
function setIntent(S){const f=S.f;let [t,n]=intentAt(S,f.i);if(f.k==='song'){t='a';n=f.wave}else if(f.cut&&t==='a'){n=FOES[f.k].cut;f.cut=0}if(t==='a'&&S.stab<=0)f.late++;f.it=t;f.n=t==='a'?n+f.late:0;f.hidden=t==='h'?1:0}
const incoming=f=>f.it==='a'&&!f.skip?Math.max(0,f.n-f.red):0;
function hitMe(S,d){const f=S.f;if(d<=0)return;if(f.dodge){f.dodge=0;fx(S,'dodge',{});return}const b=Math.min(f.block,d);f.block-=b;d-=b;if(b)fx(S,'blocked',{n:b});if(d>0&&f.first&&S.eq&&S.eq.k==='tchoang'&&f.k!=='song'){f.first=0;fx(S,'dodge',{});return}if(d>0){S.hp-=d;f.hurt=1;fx(S,'hurt',{n:d});if(S.hp<=0){S.hp=0;finish(S,'guc')}}}
function hit(S,d,ps,pierce){const f=S.f;if(f.an&&(f.an.k==='adom'&&!f.don||f.an.k==='dendom'))d+=2;f.don=1;d+=f.focus;f.focus=0;if(f.ink){d+=2;ps=ps.concat('bong');f.ink=0}
 const weak=f.k!=='song'&&(ps.includes(f.weak)||(f.an&&f.an.k==='amat'));if(weak){if(!f.crack){f.crack=1;fx(S,'weak',{});say(S,'Trúng điểm yếu: vết rạn hiện ra.','good')}if(f.an&&f.an.k==='abong')d+=4}
 if(f.hidden&&!pierce)d=Math.ceil(d/2);if(f.k==='song'){const r=Math.ceil(d/2);f.red+=r;fx(S,'hit',{n:r,w:1});return}
 f.hp-=d;f.did+=d;fx(S,'hit',{n:d,weak});if(f.it==='w'&&f.did>=7&&!f.cut){f.cut=1;fx(S,'cut',{});say(S,'Ngắt được đòn lấy đà.','good')}if(f.hp<=0)win(S,0)}
const sealAt=f=>Math.floor(f.max*(f.crack?1/2:1/3));
const canSeal=f=>f.k!=='san'&&f.k!=='song'&&f.hp<=sealAt(f);
const cost=k=>({don:1,the:1,an:2,vat:0}[CARDS[k].t]);
function playable(S,x){const f=S.f;if(S.phase!=='fight'||!f)return false;const k=x.k,t=CARDS[k].t;if(x.b){if(f.rest.includes(k)||f.usedB.includes(k))return false;if(k==='socuu')return !f.cs&&!f.item&&S.hp<S.max}
 if(t==='tb'||k==='hoso'||k==='loi')return false;if(k==='trong')return !f.item&&canSeal(f);if(k==='phao')return true;if(t==='vat')return !f.item&&!(k==='reu'&&S.hp>=S.max);if(t==='an')return !f.an&&f.beats>=2;if((k==='phan'||k==='suonggia')&&f.it!=='a'&&f.it!=='w')return false;return f.beats>=1}
function play(S,ref){ // ref: 'chem' hoặc id
 const b=typeof ref==='string';const x=b?{k:ref,b:1,m:''}:S.bag.find(y=>y.id===ref);if(!x||!playable(S,x))return false;const f=S.f,k=x.k,t=CARDS[k].t;f.beats-=cost(k);if(t==='vat')f.item=1;S.stat.used++;
 fx(S,'play',{id:b?ref:x.id,k});if(b){if(k==='socuu')f.cs=1;else f.usedB.push(k)}
 let ps=props(x);const kl=S.eq&&S.eq.k==='kiemlua';if(k==='chem'&&S.eq&&(S.eq.k==='tkinh'||kl))ps=['sang'];
 if(!b){x.u--;if(x.u<=0||t==='an'&&0){S.bag=S.bag.filter(y=>y!==x);fx(S,'break',{id:x.id})}else fx(S,'crack',{id:x.id})}
 if(t==='don'){const d={chem:kl?7:4,vanhoa:5,meomuc:6,hamden:16,mattroi:9,kinh:7,duoc:f.hidden?9:6,gai:5,meo:4,dinh:9,lanh:6,nanh:11,rex:9,den:8,luoi:f.hurt?6:12,tim:20,nhat:16,scho:8}[k],times={meo:2,vanhoa:3,meomuc:2,mattroi:3}[k]||1;const go=()=>{if(S.f&&S.phase==='fight')hit(S,d,ps,k==='rex')};
  if(k==='gai')f.red+=2;if(k==='nhat')f.skip=1;if(k==='den')f.peek=f.turn+2;if(k==='lanh')f.quiet=1;const dbl=f.dbl;f.dbl=0;const foc=f.focus;for(let i=0;i<times;i++)go();if(dbl){if(S.f)S.f.focus=foc;for(let i=0;i<times;i++)go()}if(k==='meomuc'&&S.f)S.f.dodge=1;
  if(k==='tim')heal(S,10);if(k==='scho')heal(S,2);if(k==='dinh'&&S.phase!=='end'){S.hp-=1;fx(S,'hurt',{n:1});if(S.hp<=0){S.hp=0;finish(S,'guc')}}}
 else if(t==='the'){let g={do:6,phan0:3,cua:9,man:6,guong:4,lui:3,vong:12,sgac:9,khiendinh:12}[k]||0;if(f.an&&f.an.k==='atrang')g+=3;f.block+=g;if(g)fx(S,'block',{n:g});if(k==='do'&&S.eq&&S.eq.k==='treu')heal(S,1);if(k==='do'&&S.eq&&S.eq.k==='aorung')heal(S,2);
  if(k==='tap')f.focus+=4;if(k==='leo')f.red+=5;if(k==='longgai')f.red+=8;if(k==='phan'||k==='suonggia')f.skip=1;if(k==='toi')f.dbl=1;if(k==='ngung')f.beats+=2;if(k==='stre')f.dodge=1;if(k==='man')f.quiet=1;if(k==='lui'){if(f.rest.length)f.rest.shift();else f.usedB.shift()}
  const g5=S.eq&&S.eq.k==='tgang';let d={phan0:g5?5:2,leo:2,guong:4,sgac:5,khiendinh:6,longgai:6,suonggia:5}[k]||0;if(k==='phan0'&&g5)ps=['re'];if(d){const fo=f.focus;f.focus=0;const dn=f.don;hit(S,d,ps);if(S.f){S.f.focus=fo;S.f.don=dn}}}
 else if(t==='an'){f.an={k,id:x.id};if(k==='adom')f.don=0;if(k==='gainam')f.block+=4;fx(S,'an',{k})}
 else{if(k==='socuu')heal(S,3);if(k==='reu')heal(S,5);if(k==='keo'){heal(S,3);shift(S,3)}if(k==='muc')f.ink=1;if(k==='chuong')shift(S,6);if(k==='banh'){heal(S,10);shift(S,4)}if(k==='khucru')shift(S,14);if(k==='phao')finish(S,'phao');if(k==='trong')win(S,1)}
 return true}
function endTurn(S){const f=S.f;if(!f||S.phase!=='fight')return false;
 if(f.skip)fx(S,'skip',{});else if(f.it==='a'){fx(S,'strike',{});hitMe(S,incoming(f))}else if(f.it==='r'){say(S,'Đứa trẻ tan vào sương.');S.foe=null;return after(S)}
 if(S.phase!=='fight')return true;
 if(f.an){if(f.an.k==='areu')heal(S,1);if(f.an.k==='sbuom'||f.an.k==='gainam'){const pw=f.an.k==='gainam'?4:3;const q=f.focus,d=f.don;f.focus=0;f.don=1;hit(S,pw,CARDS[f.an.k].p==='re'?['re']:[]);if(S.phase!=='fight')return true;f.focus=q;f.don=d}}
 if(f.mut.includes('hoi')&&f.hp>0)f.hp=Math.min(f.max,f.hp+2);
 if(f.k!=='song'&&!f.quiet)shift(S,-2);
 f.rest=f.usedB.slice();if(f.an&&f.an.k==='avong')f.rest.shift();f.usedB=[];Object.assign(f,{beats:2,item:0,block:0,red:0,skip:0,did:0,don:0,quiet:0,dodge:0});if(f.an&&f.an.k==='gainam')f.block=4;f.turn++;f.i++;
 if(f.k==='song')return gateTick(S);setIntent(S);return true}
function win(S,sealed){const f=S.f,k=f.k;if(sealed){S.stat.seal++;const x=mk(S,FOES[k].seal);S.bag.push(x);say(S,FOES[k].n+' đã ở trong thẻ.','good');fx(S,'seal',{id:x.id});S.foe=null;after(S);shift(S,8)}
 else{S.stat.kill++;S.foe=null;if(k==='san'){S.hunter={d:6,hp:FOES.san.hp};say(S,'Kẻ săn đuổi lùi lại. Nó sẽ quay lại.','good')}fx(S,'kill',{});S.items=S.items.slice(0,4);S.items.push(mk(S,roll(S,S.zone,.25)));S.free=Math.max(1,S.free);after(S)}}
function after(S){if(S.eq&&/^(tkinh|tgang|treu|tchoang|aorung|kiemlua)$/.test(S.eq.k))wearEq(S);S.f=null;S.phase='explore';if(!S.routes.length||S.routesAt!==S.turns)makeRoutes(S);S.routesAt=S.turns;S.acts=0;return true}
function flee(S,how){const f=S.f;if(!f||f.k==='song'||S.phase!=='fight')return false;if(how==='hp'){if(S.hp<=4)return false;S.hp-=4;fx(S,'hurt',{n:4})}else{const i=S.bag.findIndex(x=>x.id===how);if(i<0)return false;S.bag.splice(i,1)}
 if(f.k==='san'){S.hunter.hp=Math.max(12,f.hp);S.hunter.d=2}S.f=null;S.turns++;const nb=ZONES[S.zone].adj.filter(y=>!S.closed.includes(y)).sort((a,b)=>gateDist(S,a)-gateDist(S,b));if(nb.length){S.zone=nb[0];if(!S.seen.includes(nb[0]))S.seen.push(nb[0])}S.deep=0;shift(S,-3);checkMission(S);arrive(S,{to:S.zone,safe:1});say(S,'Bạn chạy được sang '+ZONES[S.zone].n+'.');return true}
const fightNow=(S)=>{if(!S.foe||S.phase!=='explore')return false;return startFight(S,S.foe.k,false)};
// ---- giữ cổng
function signal(S){if(S.phase!=='explore'||!gates(S).includes(S.zone)||S.foe&&S.foe.k==='san')return false;S.gate={left:3,burn:0,cut:0,n:0,plus:0};startFight(S,'song');waveSet(S);say(S,'Tín hiệu đã phát. Giữ vững 3 lượt.');return true}
function waveSet(S){const g=S.gate,f=S.f;f.wave=7+g.n*3+band(S)*2+g.plus+(S.hunter?1:0);setIntent(S)}
function gateTick(S){const g=S.gate;g.n++;g.left--;if(g.left<=0){finish(S,'cong');return true}waveSet(S);return true}
const gateFree=S=>S.f&&S.f.k==='song'&&S.phase==='fight'&&S.f.beats===2&&!S.f.usedB.length;
function burn(S,id){if(!S.gate||!S.f||S.f.k!=='song')return false;const i=S.bag.findIndex(x=>x.id===id);if(i<0)return false;const x=S.bag[i],v=val(x);if(!v||S.gate.cut>=2||S.f.beats<2&&!S.gate.fire)return false;S.gate.fire=1;S.f.beats=0;S.bag.splice(i,1);S.stat.burn++;fx(S,'burn',{id});S.gate.burn+=v;
 const c=Math.min(2,Math.floor(S.gate.burn/5));while(S.gate.cut<c){S.gate.cut++;S.gate.left--}if(S.gate.left<=0)finish(S,'cong');return true}
function scavenge(S){if(!gateFree(S)||S.bag.length>=6)return false;const x=mk(S,roll(S,S.zone,.1));S.bag.push(x);S.gate.plus+=2;S.f.beats=0;fx(S,'take',{id:x.id});return endTurn(S)}
function gateEnd(S){if(S.gate)S.gate.fire=0;return endTurn(S)}
function finish(S,how){S.phase='end';S.end={how,ok:how!=='guc',max:how==='cong'?2:how==='phao'?1:0};S.f=null;if(how==='cong'&&S.mission==='hoso'&&S.bag.some(x=>x.k==='hoso'))S.mdone=true;if(how==='guc'||how==='phao'&&S.mission==='hoso')S.mdone=how!=='guc'&&S.mdone;S.bag=S.bag.filter(x=>x.k!=='hoso');fx(S,'end',{how})}
function giveUp(S){finish(S,'guc');return true}
// ---- bot
function clone(S){return JSON.parse(JSON.stringify(S))}
function score(S){if(S.phase==='end')return S.end.ok?1e4:-1e4;const f=S.f;if(!f)return 500+S.hp*12+S.stab*.3+S.bag.reduce((a,x)=>a+val(x),0)*1.2;const inc=Math.max(0,incoming(f)-f.block);const T=clone(S);let v=(S.hp-(f.dodge?0:inc))*12+S.bag.reduce((a,x)=>a+val(x),0)*1.2;if(S.hp-inc<=0&&!f.dodge)v-=5000;if(f.k!=='song')v-=f.hp*6;v+=f.focus*2+(f.cut?25:0)+(f.an?12:0)+(f.crack?8:0);return v}
function botFight(S){for(let g=0;g<8&&S.phase==='fight';g++){let best=score(S),act=null;const mv=[...BASIC,...S.bag.map(x=>x.id)];const seen={};
  for(const a of mv){const T=clone(S);const bx=typeof a==='number'&&S.bag.find(x=>x.id===a);const key=bx?bx.k+bx.u:a;if(seen[key])continue;seen[key]=1;if(bx&&bx.k==='phao'&&S.hp>5)continue;if(!play(T,a))continue;let v=score(T);if(T.phase==='fight'&&T.f.beats>0)for(const b of [...BASIC,...T.bag.map(x=>x.id)]){const U=clone(T);if(play(U,b))v=Math.max(v,score(U)-.1)}if(v>best+.01){best=v;act=a}}
  if(act==null)break;play(S,act)}
 if(S.phase!=='fight')return;if(S.f.k==='song'){if(S.gate.cut<2&&S.f.beats===2){}const x=[...S.bag].sort((a,b)=>val(b)-val(a));if(S.f.beats===2&&S.hp<8&&x[0]&&val(x[0])>=5&&S.gate.cut<2){burn(S,x[0].id);if(S.phase!=='fight')return}gateEnd(S);return}
 if(S.f.k==='san'&&S.hp>4&&S.hp<14)return void flee(S,'hp');endTurn(S)}
function botStep(S,o){o=o||{stop:45,hp:9};if(S.phase==='fight')return botFight(S);
 if(S.phase==='event'){const e=S.ev.k;return void choose(S,e==='doi'?0:e==='guong'?(S.hp>10?0:1):e==='tu'?(S.stab>50?0:1):e==='ru'?(S.hp<14?0:1):1)}
 {const m=crafts(S)[0];if(m&&S.stab>12&&!(S.foe&&S.foe.k==='gac'))return void merge(S,m[0].id,m[1].id)}
 if(S.hp<=12){const h=S.bag.find(x=>x.k==='banh')||S.bag.find(x=>x.k==='reu'||x.k==='keo');if(h&&useOut(S,h.id))return}
 const home=S.stab<=o.stop||S.hp<=o.hp||S.turns>40;
 if(home&&gates(S).includes(S.zone))return void signal(S);
 if(S.trace&&!S.obs)return void look(S);
 if(S.foe&&S.foe.k==='tre'&&S.bag.some(x=>x.k==='trong'))return void fightNow(S);
 if(S.items.length&&S.free>0&&!(S.foe&&S.foe.k==='gac'&&S.hp<15)&&!(S.foe&&S.foe.k==='cho'&&S.hp<11)){const x=[...S.items].sort((a,b)=>(CARDS[b.k].r%5)-(CARDS[a.k].r%5))[0];if(S.bag.length>=6){const w=[...S.bag].filter(y=>y.k!=='trong'&&y.k!=='hoso').sort((a,b)=>val(a)-val(b))[0];if(w&&val(w)<val(x)&&S.items.length<6){drop(S,w.id)}else{S.free=0}return}if(CARDS[x.k].t==='tb'&&!S.eq){if(take(S,x.id)&&S.phase==='explore')wear(S,x.id);return}take(S,x.id);return}
 if(!home&&S.searched<1&&S.stab>55&&!S.foe&&rnd(S)<.5)return void search(S);
 let r=S.routes.map((x,i)=>[x,i]);let pickR;if(home)pickR=r.filter(([x])=>!x.deep).sort((a,b)=>gateDist(S,a[0].to)-gateDist(S,b[0].to))[0];if(!pickR)pickR=r[Math.floor(rnd(S)*r.length)];if(!pickR){giveUp(S);S.stuck=1;return}move(S,pickR[1])}
root.CORE={TYPE,RAR,PROP,RECIPES,CRAFT,recipe,crafts,CARDS,BASIC,LOOT,ZONES,FOES,MUT,STORY,GSTORY,EVENTS,newRun,move,take,look,search,drop,wear,unwear,merge,mergeOk,hide,trade,choose,useOut,play,playable,endTurn,flee,fightNow,signal,burn,scavenge,gateEnd,giveUp,clone,botStep,val,uses,props,band,gates,gateDist,incoming,sealAt,canSeal,cost,intentAt,gateFree};
})(typeof globalThis!=='undefined'?globalThis:this);
if(typeof module!=='undefined')module.exports=globalThis.CORE;
