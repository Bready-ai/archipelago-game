// All combat uses metres on the ground plane. Render rate never changes attack timings.
export const C = Object.freeze({
  playerRadius: .38, robotRadius: .88, speed: 4.25,
  attackRange: 1.85, attackHalfAngle: .95, attackWindup: .16, attackActive: .12, attackDuration: .62,
  dodgeDuration: .32, dodgeSpeed: 9.2, dodgeCooldown: .9,
  robotRange: 3.1, robotHalfAngle: .73, robotWindup: 1.16, robotActive: .25, robotRecovery: 1.8,
  pulseDelay: .83, pulseDuration: .88, pulseRange: 3.8, pulseBand: .055,
});
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export function sectorHits(origin, angle, range, halfAngle, target, radius) {
  const dx=target.x-origin.x, dz=target.z-origin.z, d=Math.hypot(dx,dz);
  if(d>range+radius)return false;
  const offset=Math.abs(wrap(Math.atan2(dx,dz)-angle));
  if(offset<=halfAngle)return true;
  // Distance to the finite boundary segment, including the circular target's radius.
  const excess=offset-halfAngle, along=Math.max(0,Math.min(range,d*Math.cos(excess)));
  return d*d+along*along-2*d*along*Math.cos(excess)<=radius*radius;
}
export function pulseRadius(age){
  return C.pulseRange*Math.max(0,Math.min(1,(age-C.pulseDelay)/C.pulseDuration));
}
function dodgeIsActive(player){
  return player.state==='dodge'&&player.t>=.025&&player.t<=.29;
}
export class Combat {
  constructor(emit=()=>{}) { this.emit=emit; this.reset(false); }
  reset(play=true) {
    this.mode=play?'playing':'intro'; this.time=0;this.hits=0;this.misses=0;this.dodges=0;this.elapsed=0;
    this.player={x:-2.4,z:2.6,angle:2.45,hp:100,state:'idle',t:0,cd:0,inv:0,hit:false,dx:0,dz:0,attackAngle:0};
    this.robot={x:1.3,z:-.9,angle:-.7,hp:180,state:'approach',t:0,cd:.9,hit:false,locked:false,charged:false};
    this.counterReady=false;this.counters=0;this.pulse=null;
    this.attackBuffer=0; this.dodgeBuffer=0;this.obstacles=[{x:-7.5,z:-3.4,r:1.45},{x:7.3,z:2.4,r:1},{x:6.9,z:-4.5,r:1.1},{x:-6.8,z:4.5,r:.85}];
    this.emit('reset');
  }
  start(){this.reset(true)}
  pause(){if(this.mode==='playing')this.mode='paused';else if(this.mode==='paused')this.mode='playing'}
  move(entity,dx,dz,radius) {
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
    for(let i=0;i<steps;i++) {
      entity.x=Math.max(-8.1+radius,Math.min(8.1-radius,entity.x+dx/steps));
      entity.z=Math.max(-5.9+radius,Math.min(5.9-radius,entity.z+dz/steps));
      for(const o of this.obstacles) {
        const d=dist(entity,o),min=radius+o.r;
        if(d<min){const a=Math.atan2(entity.x-o.x,entity.z-o.z);entity.x=o.x+Math.sin(a)*min;entity.z=o.z+Math.cos(a)*min;}
      }
      const other=entity===this.player?this.robot:this.player;
      if(other.hp>0) {
        const d=dist(entity,other),min=C.playerRadius+C.robotRadius;
        if(d<min){const a=d>.0001?Math.atan2(entity.x-other.x,entity.z-other.z):entity.angle+Math.PI;entity.x=other.x+Math.sin(a)*min;entity.z=other.z+Math.cos(a)*min;}
      }
    }
  }
  hurtPlayer(damage,source){
    const p=this.player;
    p.hp=Math.max(0,p.hp-damage);p.inv=.9;
    this.emit('player-hit',{x:p.x,z:p.z,damage,source});
    if(p.hp===0){p.state='dead';p.t=0;this.mode='lost';this.emit('lose');}
  }
  advancePulse(dt){
    const pulse=this.pulse;
    if(!pulse)return;
    const previousRadius=pulseRadius(pulse.age);
    pulse.age+=dt;
    if(pulse.age<C.pulseDelay)return;
    const radius=pulseRadius(pulse.age),distance=dist(this.player,pulse);
    const onFront=distance+C.playerRadius>=previousRadius*(1-C.pulseBand)&&distance-C.playerRadius<=radius*(1+C.pulseBand);
    if(!pulse.crossed&&onFront){
      pulse.crossed=true;
      if(!dodgeIsActive(this.player)&&this.player.inv<=0)this.hurtPlayer(16,'pulse');
    }
    if(pulse.age>=C.pulseDelay+C.pulseDuration)this.pulse=null;
  }
  update(dt,input={}) {
    if(this.mode!=='playing')return;
    this.time+=dt;this.elapsed+=dt;
    const p=this.player,r=this.robot;
    p.inv=Math.max(0,p.inv-dt);p.cd=Math.max(0,p.cd-dt);r.cd=Math.max(0,r.cd-dt);
    this.attackBuffer=Math.max(0,this.attackBuffer-dt);this.dodgeBuffer=Math.max(0,this.dodgeBuffer-dt);
    if(input.attack)this.attackBuffer=.14;
    if(input.dodge)this.dodgeBuffer=.14;
    const mx=input.x||0,mz=input.z||0,ml=Math.hypot(mx,mz),nx=ml?mx/ml:0,nz=ml?mz/ml:0;
    if(p.state!=='attack'&&p.state!=='dodge'&&Number.isFinite(input.angle))p.angle=input.angle;
    if(this.dodgeBuffer>0&&p.cd<=0&&(p.state==='idle'||p.state==='attack'&&p.t>=.28)) {
      p.state='dodge';p.t=0;p.cd=C.dodgeCooldown;p.dx=ml?nx:Math.sin(p.angle);p.dz=ml?nz:Math.cos(p.angle);
      this.dodgeBuffer=0;this.attackBuffer=0;this.dodges++;this.emit('dodge',p);
    } else if(this.attackBuffer>0&&p.state==='idle') {
      p.state='attack';p.t=0;p.hit=false;p.attackAngle=Number.isFinite(input.angle)?input.angle:p.angle;p.angle=p.attackAngle;
      this.attackBuffer=0;this.emit('swing',p);
    }
    p.t+=dt;
    if(p.state==='dodge') {
      this.move(p,p.dx*C.dodgeSpeed*dt,p.dz*C.dodgeSpeed*dt,C.playerRadius);
      if(p.t>=C.dodgeDuration){p.state='idle';p.t=0;}
    } else {
      const speed=C.speed*(p.state==='attack'?(p.t<.28?.24:.67):1);
      const amount=Math.min(1,ml);
      this.move(p,nx*speed*amount*dt,nz*speed*amount*dt,C.playerRadius);
      if(p.state==='attack') {
        if(p.t>=C.attackWindup&&!p.hit) {
          p.hit=true;
          if(sectorHits(p,p.attackAngle,C.attackRange,C.attackHalfAngle,r,C.robotRadius)) {
            const vulnerable=r.state==='recover',counter=this.counterReady&&(r.state==='strike'||vulnerable);
            const damage=counter?45:vulnerable?30:18;
            if(counter){this.counterReady=false;this.counters++;}
            r.hp=Math.max(0,r.hp-damage);this.hits++;
            this.emit('robot-hit',{x:r.x,z:r.z,damage,vulnerable,counter});
            if(r.hp<=0){r.state='dead';r.t=0;this.mode='won';this.emit('win');return;}
          }else{this.misses++;this.emit('miss',{x:p.x+Math.sin(p.angle)*1.4,z:p.z+Math.cos(p.angle)*1.4});}
        }
        if(p.t>=C.attackDuration){p.state='idle';p.t=0;}
      }
    }
    this.advancePulse(dt);
    if(this.mode!=='playing')return;
    r.t+=dt;
    const distance=dist(p,r),targetAngle=Math.atan2(p.x-r.x,p.z-r.z);
    if(r.state==='approach') {
      r.angle+=wrap(targetAngle-r.angle)*Math.min(1,dt*3.5);
      if(distance>2.75)this.move(r,Math.sin(targetAngle)*1.35*dt,Math.cos(targetAngle)*1.35*dt,C.robotRadius);
      if(distance<=3.45&&r.cd<=0){r.state='windup';r.t=0;r.hit=false;r.locked=false;r.charged=r.hp<=90;this.emit('windup',r);}
    } else if(r.state==='windup') {
      if(r.t<.44)r.angle+=wrap(targetAngle-r.angle)*Math.min(1,dt*5);
      else if(!r.locked){r.locked=true;this.emit('lock',r);}
      if(r.t>=C.robotWindup-.14&&r.t-dt<C.robotWindup-.14)this.emit('hammer-swing');
      if(r.t>=C.robotWindup){
        r.state='strike';r.t=0;
        const impact={x:r.x+Math.sin(r.angle)*2.4,z:r.z+Math.cos(r.angle)*2.4};
        if(r.charged)this.pulse={...impact,age:0,crossed:false};
        this.emit('slam',impact);
      }
    } else if(r.state==='strike') {
      if(!r.hit&&sectorHits(r,r.angle,C.robotRange,C.robotHalfAngle,p,C.playerRadius)) {
        r.hit=true;
        if(dodgeIsActive(p)){
          // Reward passing through the danger at contact, once per swing.
          this.counterReady=r.t<=.075&&p.t<=.16;
          this.emit(this.counterReady?'perfect':'evade',p);
        }else if(p.inv<=0)this.hurtPlayer(34,'hammer');
        if(this.mode==='lost')return;
      }
      if(r.t>=C.robotActive){r.state='recover';r.t=0;this.emit('recover',r);}
    }else if(r.state==='recover'&&r.t>=C.robotRecovery){this.counterReady=false;r.state='approach';r.t=0;r.cd=.8;}
  }
}
