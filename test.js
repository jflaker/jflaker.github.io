const T=require('./tools.js');const assert=require('assert');
const d=(min,hr,dom,mon,dow)=>T.describeCron({min,hr,dom,mon,dow});
const cases=[
 [['0','9','*','*','*'],'At 9:00 AM.'],
 [['*/5','*','*','*','*'],'Every 5 minutes.'],
 [['30','2','*','*','1-5'],'At 2:30 AM, on Monday through Friday.'],
 [['0','0','1','*','*'],'At 12:00 AM, on the 1st of the month.'],
 [['0','*','*','*','*'],'At the top of every hour.'],
 [['15','8,17','*','*','*'],'At 8:15 AM and 5:15 PM.'],
 [['0','9','*','JAN-MAR','mon'],'At 9:00 AM, in January through March, on Monday.'],
 [['0','0','*','*','7'],'At 12:00 AM, on Sunday.'],
 [['*','*','*','*','*'],'Every minute.'],
];
cases.forEach(([f,e])=>{const r=d(...f);assert(r.ok,JSON.stringify(r));assert.strictEqual(r.text,e,f.join(' '))});
assert(!d('60','9','*','*','*').ok); assert(!d('0','24','*','*','*').ok); assert(!d('x','9','*','*','*').ok); assert(!d('5/2','9','*','*','*').ok);
assert(!d('0','9','*','13','*').ok); assert(!d('0','9','*','*','8').ok);
assert(d('0','9','15','*','1').text.includes('either'));
console.log('cron describe ok');
const line=T.cronLine({min:'0',hr:'9',dom:'*',mon:'*',dow:'1-5'},"/home/u/it's.sh",'/tmp/x.log');
assert.strictEqual(line,"0 9 * * 1-5 /home/u/it's.sh >> /tmp/x.log 2>&1");
console.log(T.cronInstall(line,true));
// timer
let t=T.buildTimer({name:'backup',desc:'Nightly backup',cmd:'/usr/local/bin/backup.sh',kind:'daily',time:'2:30',persistent:true,rndSec:300});
assert(t.ok);assert(t.timer.includes('OnCalendar=*-*-* 02:30:00')&&t.timer.includes('Persistent=true')&&t.timer.includes('RandomizedDelaySec=300'));
console.log(t.service+t.timer+t.install);
t=T.buildTimer({name:'w',cmd:'/bin/true',kind:'weekly',weekday:'Sun',time:'04:00'});assert(t.timer.includes('OnCalendar=Sun *-*-* 04:00:00'));
t=T.buildTimer({name:'e',cmd:'/bin/true',kind:'every',every:15});assert(t.timer.includes('OnUnitActiveSec=15min')&&!t.timer.includes('Persistent'));
t=T.buildTimer({name:'e.timer',cmd:'bin/true',kind:'daily',time:'99:00'});assert(!t.ok&&t.errors.length===3);
t=T.buildTimer({name:'p',desc:'50% done',cmd:'/bin/echo 100%',kind:'hourly'});assert(t.service.includes('50%% done')&&t.service.includes('100%%'));
console.log('timer ok');
// santa
const names=['Ann','Bob','Cy','Di','Ed','Flo','Gus'];
for(let i=0;i<3000;i++){const r=T.drawSanta(names);assert(r.ok);const recv=new Set(r.pairs.map(p=>p.receiver));assert.strictEqual(recv.size,names.length);r.pairs.forEach(p=>assert.notStrictEqual(p.giver,p.receiver));}
for(let n=3;n<=4;n++)for(let i=0;i<500;i++){const r=T.drawSanta(names.slice(0,n));assert(r.ok);r.pairs.forEach(p=>assert.notStrictEqual(p.giver,p.receiver));}
assert(!T.drawSanta(['a','b']).ok);assert(!T.drawSanta(['a','A','c']).ok);
assert.deepStrictEqual(T.parseNames('Ann, Bob\n  Cy  ;\n\nDi Lo'),['Ann','Bob','Cy','Di Lo']);
// rough uniformity for n=3: two derangements
let c={};for(let i=0;i<4000;i++){const k=T.drawSanta(['a','b','c']).pairs.map(p=>p.receiver).join('');c[k]=(c[k]||0)+1}
console.log(c);
console.log('santa ok');
