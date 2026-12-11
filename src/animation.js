import * as THREE from 'three';
import { C } from './combat.js';
import { GROUND_Y,HAMMER_SHAFT,HAMMER_SOLE,HAMMER_MOUNT_ANGLE,HAMMER_REAR_GRIP,HAMMER_BRACE_X } from './actors.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
function interpolate(a,b,t){const result={};for(const key of Object.keys(a))result[key]=Array.isArray(a[key])?a[key].map((v,i)=>mix(v,b[key][i],t)):mix(a[key],b[key],t);return result;}
function track(t,frames){
  if(t<=frames[0][0])return interpolate(frames[0][1],frames[0][1],0);
  for(let i=1;i<frames.length;i++)if(t<=frames[i][0]){let u=clamp((t-frames[i-1][0])/(frames[i][0]-frames[i-1][0]));u=frames[i][2]==='accelerate'?u*u:smooth(u);return interpolate(frames[i-1][1],frames[i][1],u);}
  const last=frames.at(-1)[1];return interpolate(last,last,0);
}
const FOX_GUARD={pelvis:[0,.72,0],hipYaw:.03,chestYaw:-.13,chestPitch:.08,chestRoll:0,headPitch:-.04,
  rightHand:[-.37,1.11,.30],leftHand:[.30,1.20,.26],swordYaw:-.28,swordPitch:-.12,swordRoll:.05};
const foxPose=(extra)=>({...FOX_GUARD,...extra});
const FOX_ATTACK=[
  [0,FOX_GUARD],
  [.085,foxPose({pelvis:[-.045,.69,-.035],hipYaw:-.15,chestYaw:-.52,chestPitch:.02,rightHand:[-.50,1.26,-.07],leftHand:[.27,1.26,.18],swordYaw:-1.36,swordPitch:-.18,swordRoll:-.20})],
  [C.attackWindup,foxPose({pelvis:[.015,.70,.07],hipYaw:.16,chestYaw:.16,chestPitch:.17,rightHand:[-.08,1.15,.49],leftHand:[.37,1.18,.08],swordYaw:0,swordPitch:-.06,swordRoll:.10}),'accelerate'],
  [C.attackWindup+C.attackActive,foxPose({pelvis:[.06,.68,.055],hipYaw:.26,chestYaw:.56,chestPitch:.13,rightHand:[.30,1.01,.27],leftHand:[.28,1.26,.03],swordYaw:1.24,swordPitch:.10,swordRoll:.32})],
  [.39,foxPose({pelvis:[.035,.70,.015],hipYaw:.13,chestYaw:.32,chestPitch:.10,rightHand:[.22,1.02,.16],swordYaw:1.0,swordPitch:.03})],
  [C.attackDuration,FOX_GUARD],
];
const CONTACT_PITCH=HAMMER_MOUNT_ANGLE;
const ROBOT_GUARD={pelvis:[0,1.17,0],hipYaw:0,chestYaw:0,chestPitch:.025,chestRoll:0,headPitch:0,
  grip:[-1.07,1.40+Math.sin(.22)*HAMMER_SHAFT,1.25-Math.cos(.22)*HAMMER_SHAFT],hammerPitch:.22,leftHand:[.95,1.40,.3]};
const robotPose=extra=>({...ROBOT_GUARD,...extra});
const IMPACT_GRIP=[0,GROUND_Y+HAMMER_SOLE+HAMMER_SHAFT*Math.sin(CONTACT_PITCH),2.4-HAMMER_SHAFT*Math.cos(CONTACT_PITCH)];
const ROBOT_IMPACT=robotPose({pelvis:[.06,.98,.10],hipYaw:.16,chestYaw:.40,chestPitch:.47,chestRoll:-.10,headPitch:-.24,
  grip:IMPACT_GRIP,hammerPitch:CONTACT_PITCH,leftHand:[1.28,1.34,.08]});
const LOAD_GRIP=[-1.30,1.55,-.26];
const APEX_GRIP=[-.88,2.93,.36],APEX_PITCH=-2.04;
const ROBOT_APEX=robotPose({pelvis:[-.10,1.10,-.08],hipYaw:-.17,chestYaw:-.40,chestPitch:-.13,chestRoll:.13,headPitch:.09,
  grip:APEX_GRIP,hammerPitch:APEX_PITCH,leftHand:[1.12,2.05,.82]});
const DROP_START=.81;
// Pelvis turns first. The wrist starts forward while the head is still behind it.
const ROBOT_WINDUP=[
  [0,ROBOT_GUARD],
  [.19,robotPose({pelvis:[-.13,1.01,-.09],hipYaw:-.15,chestYaw:-.26,chestPitch:.23,chestRoll:.12,headPitch:-.12,
    grip:LOAD_GRIP,hammerPitch:.04,leftHand:[.92,1.86,.75]})],
  [.50,robotPose({pelvis:[-.12,1.08,-.09],hipYaw:-.20,chestYaw:-.45,chestPitch:.03,chestRoll:.16,headPitch:-.01,
    grip:[-1.43,2.34,.03],hammerPitch:-1.04,leftHand:[1.06,2.03,.86]})],
  [DROP_START,ROBOT_APEX],
  [.94,robotPose({...ROBOT_APEX,pelvis:[.025,1.06,.035],hipYaw:.13,chestYaw:-.04,chestPitch:.05,chestRoll:.045,headPitch:-.05,
    leftHand:[1.36,1.85,.64]})],
  [C.robotWindup,ROBOT_IMPACT],
];
// The planted head is a fulcrum. The upper body follows through, then pulls
// against the handle before the tool finally leaves the ground.
const BRACED=robotPose({...ROBOT_IMPACT,pelvis:[.08,.94,.12],chestPitch:.47,chestYaw:-.05,leftHand:[1.18,1.22,.13]});
const ROBOT_STRIKE=[[0,ROBOT_IMPACT],[.12,BRACED],[C.robotActive,BRACED]];
const ROBOT_RECOVERY=[
  [0,BRACED],
  [.26,robotPose({...ROBOT_IMPACT,pelvis:[-.04,1.02,.15],hipYaw:.08,chestYaw:-.07,chestPitch:.35})],
  [.66,robotPose({pelvis:[-.12,1.06,-.035],hipYaw:-.08,chestYaw:-.12,chestPitch:.21,chestRoll:.10,headPitch:-.09,
    grip:[-1.10,1.58,1.00],hammerPitch:.58,leftHand:[.91,1.67,.67]})],
  [1.12,robotPose({pelvis:[-.045,1.12,-.055],hipYaw:-.08,chestYaw:-.13,chestPitch:-.05,chestRoll:.04,
    grip:[-1.21,1.92,-.10],hammerPitch:.26,leftHand:[.97,1.58,.44]})],
  [C.robotRecovery,ROBOT_GUARD],
];
export function sampleFoxPose(state,t,contactYaw=0){
  const pose=state==='attack'?track(t,FOX_ATTACK):foxPose({pelvis:[...FOX_GUARD.pelvis],rightHand:[...FOX_GUARD.rightHand],leftHand:[...FOX_GUARD.leftHand]});
  if(state==='attack'&&contactYaw){
    const weight=t<=C.attackWindup?smooth((t-.085)/(C.attackWindup-.085)):1-smooth((t-C.attackWindup)/(C.attackDuration-C.attackWindup));
    const yaw=contactYaw*weight,c=Math.cos(yaw),s=Math.sin(yaw),[x,y,z]=pose.rightHand;
    pose.rightHand=[x*c+z*s,y,-x*s+z*c];pose.swordYaw+=yaw;pose.chestYaw+=yaw*.50;pose.hipYaw+=yaw*.25;
  }
  return pose;
}
export function sampleRobotPose(state,t){
  const pose=state==='windup'?track(t,ROBOT_WINDUP):state==='strike'?track(t,ROBOT_STRIKE):state==='recover'?track(t,ROBOT_RECOVERY):robotPose({pelvis:[...ROBOT_GUARD.pelvis]});
  if(state==='windup'&&t>.19&&t<=DROP_START){
    const u=smooth((t-.19)/(DROP_START-.19));
    pose.grip=LOAD_GRIP.map((v,i)=>mix(v,APEX_GRIP[i],u));
    pose.grip[0]-=.36*Math.sin(Math.PI*u);
    pose.hammerPitch=mix(.04,APEX_PITCH,u**1.15);
  }
  if(state==='windup'&&t>DROP_START){
    const u=clamp((t-DROP_START)/(C.robotWindup-DROP_START));
    pose.grip=APEX_GRIP.map((v,i)=>mix(v,IMPACT_GRIP[i],smooth(u**1.4)));
    pose.grip[2]+=.51*Math.sin(Math.PI*u)*smooth(u/.26);
    pose.hammerPitch=mix(APEX_PITCH,CONTACT_PITCH,u**2);
  }
  const [x,y,z]=pose.grip,pitch=pose.hammerPitch;
  pose.hammerHead=[x,y-HAMMER_SHAFT*Math.sin(pitch),z+HAMMER_SHAFT*Math.cos(pitch)];
  // The spare claw catches the rear grip after impact and helps unseat the head.
  const brace=state==='strike'?smooth(t/.18):state==='recover'?1-smooth((t-.26)/.30):0;
  if(brace){
    const rear=[x+HAMMER_BRACE_X,y-HAMMER_REAR_GRIP*Math.sin(pitch),z+HAMMER_REAR_GRIP*Math.cos(pitch)];
    pose.leftHand=pose.leftHand.map((v,i)=>mix(v,rear[i],brace));
  }
  pose.brace=brace;
  return pose;
}
export function recoilEnvelope(age,strength=1){return age<0?0:Math.exp(-age*8)*Math.sin(age*19)*strength;}
export function localDirection(x,z,angle){const c=Math.cos(angle),s=Math.sin(angle);return{x:c*x-s*z,z:s*x+c*z};}

const DOWN=new THREE.Vector3(0,-1,0),UP=new THREE.Vector3(0,1,0);
const target=new THREE.Vector3(),pole=new THREE.Vector3(),direction=new THREE.Vector3(),bend=new THREE.Vector3(),elbow=new THREE.Vector3(),forearm=new THREE.Vector3();
const q=new THREE.Quaternion(),q2=new THREE.Quaternion(),euler=new THREE.Euler(0,0,0,'YXZ');
// Two bone analytic IK. The shoulder/hip owns the upper bone; the elbow/knee is its child.
function solveLimb(frame,limb,point,polePoint,stability=0){
  frame.localToWorld(target.fromArray(point));limb.upper.parent.worldToLocal(target);target.sub(limb.upper.position);
  frame.localToWorld(pole.fromArray(polePoint));limb.upper.parent.worldToLocal(pole);pole.sub(limb.upper.position);
  const d=clamp(target.length(),Math.abs(limb.l1-limb.l2)+.001,limb.l1+limb.l2-.001);
  direction.copy(target).normalize();target.copy(direction).multiplyScalar(d);
  bend.copy(pole).addScaledVector(direction,-pole.dot(direction));if(bend.lengthSq()<.0001)bend.set(0,0,1);bend.normalize();
  const a=(limb.l1**2-limb.l2**2+d*d)/(2*d),h=Math.sqrt(Math.max(0,limb.l1**2-a*a));
  elbow.copy(direction).multiplyScalar(a).addScaledVector(bend,h);
  limb.upper.quaternion.setFromUnitVectors(DOWN,forearm.copy(elbow).normalize());
  if(stability>0){
    // Align bone twist with the bend plane while the arm passes overhead;
    // shortest-arc orientation alone spins around an almost vertical upper arm.
    const x=new THREE.Vector3().crossVectors(direction,bend).negate().normalize();
    const y=elbow.clone().normalize().negate(),z=new THREE.Vector3().crossVectors(x,y).normalize();
    limb.upper.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)),stability);
  }
  forearm.copy(target).sub(elbow).applyQuaternion(q.copy(limb.upper.quaternion).invert()).normalize();
  limb.lower.quaternion.setFromUnitVectors(DOWN,forearm);
  limb.upper.updateMatrixWorld(true);
}
function orient(frame,node,pitch=0,yaw=0,roll=0){
  frame.getWorldQuaternion(q);q.multiply(q2.setFromEuler(euler.set(pitch,yaw,roll,'YXZ')));
  node.parent.getWorldQuaternion(q2);node.quaternion.copy(q2.invert().multiply(q));node.updateMatrixWorld(true);
}
function reactionVector(reaction,angle){const d=localDirection(reaction.x,reaction.z,angle);const a=recoilEnvelope(reaction.age,reaction.strength);return{x:d.x*a,z:d.z*a,amount:a};}
function baseBody(rig,entity,pose,reaction,deathAge){
  rig.root.position.set(entity.x,0,entity.z);rig.root.rotation.y=entity.angle;rig.visual.position.set(0,0,0);rig.visual.rotation.set(0,0,0);
  const kick=reactionVector(reaction,entity.angle);
  if(pose.grip){kick.x*=.60;kick.z*=.60;}
  rig.pelvis.position.fromArray(pose.pelvis);rig.pelvis.position.x+=kick.x;rig.pelvis.position.z+=kick.z;rig.pelvis.position.y-=Math.abs(kick.amount)*.15;
  rig.pelvis.rotation.set(0,pose.hipYaw,0);rig.spine.rotation.set(0,0,0);
  rig.chest.rotation.set(pose.chestPitch+kick.z*1.8,pose.chestYaw,pose.chestRoll-kick.x*1.7,'YXZ');
  rig.head.rotation.set(pose.headPitch-kick.z*.7,-pose.chestYaw*.55,kick.x*.35,'YXZ');
  if(entity.state==='dead'){const fall=smooth(deathAge/.65);rig.visual.rotation.z=-1.35*fall;rig.visual.position.y=-.05*fall;rig.pelvis.position.y-=.30*fall;}
  rig.root.updateMatrixWorld(true);return kick;
}
function feet(rig,entity,gait,robot=false){
  const movement=localDirection(gait.dx,gait.dz,entity.angle),amount=clamp(gait.speed/(robot?1.35:C.speed));
  const d=Math.hypot(movement.x,movement.z)||1,nx=movement.x/d,nz=movement.z/d;
  rig.legs.forEach((leg,i)=>{
    const cycle=gait.phase+i*Math.PI,travel=Math.sin(cycle)*(robot?.26:.21)*amount,lift=Math.max(0,Math.cos(cycle))*(robot?.10:.115)*amount;
    const x=(i===0?-1:1)*(robot?.53:.20)+nx*travel,z=(robot?.10:i===0?.15:-.12)+nz*travel;
    solveLimb(rig.visual,leg,[x,GROUND_Y+(robot?.13:.07)+lift,z],[x,.35,robot?.9:.7]);
    orient(rig.visual,leg.hand,0,amount*Math.atan2(nx,nz)*.12,0);
  });
}
export class ActorAnimator {
  constructor(rig,kind){this.rig=rig;this.kind=kind;this.reset({x:0,z:0});}
  reset(entity){this.plantedFeet=null;this.contactYaw=0;this.previous={x:entity.x,z:entity.z};this.gait={phase:0,dx:0,dz:0,speed:0};this.reaction={x:0,z:0,strength:0,age:10};}
  robotFeet(entity){
    const rig=this.rig;
    if(!this.plantedFeet){
      this.plantedFeet=rig.legs.map(leg=>({start:leg.hand.getWorldPosition(new THREE.Vector3()),end:new THREE.Vector3(),yaw:entity.angle}));
    }

    rig.legs.forEach((leg,i)=>{
      const foot=this.plantedFeet[i];
      const stepStart=i===0?.20:0,stepEnd=i===0?.44:.20;
      const stepping=entity.state==='windup'&&entity.t<=stepEnd;
      if(stepping||foot.end.lengthSq()===0){
        // The short settling step follows the existing aim turn, then plants in
        // world space for the locked swing, contact and the entire recovery.
        foot.end.copy(rig.visual.localToWorld(new THREE.Vector3(i===0?-.61:.60,GROUND_Y+.13,i===0?.22:-.08)));
        foot.yaw=entity.angle;
      }
      const u=entity.state==='windup'?smooth((entity.t-stepStart)/(stepEnd-stepStart)):1;
      const world=foot.start.clone().lerp(foot.end,u);
      if(entity.state==='recover'){
        const settle=smooth((entity.t-(i===0?1.28:1.55))/(i===0?.27:C.robotRecovery-1.55));
        world.lerp(rig.visual.localToWorld(new THREE.Vector3(i===0?-.53:.53,GROUND_Y+.13,.10)),settle);
        world.y+=Math.sin(Math.PI*settle)*.045;
      }
      if(stepping)world.y+=Math.sin(Math.PI*u)*.075;
      const p=rig.visual.worldToLocal(world);
      solveLimb(rig.visual,leg,p.toArray(),[i===0?-.65:.65,.4,1]);
      orient(rig.visual,leg.hand,0,foot.yaw-entity.angle,0);
    });
  }
  aimStrike(yaw){this.contactYaw=clamp(yaw,-C.attackHalfAngle,C.attackHalfAngle);}
  hit(x,z,strength){const length=Math.hypot(x,z)||1;this.reaction={x:x/length,z:z/length,strength,age:0};}
  update(entity,{dt=0,clock=0,deathAge=0,contactHold=false,advanceRecoil=true}={}){
    const rig=this.rig,g=this.gait,dx=entity.x-this.previous.x,dz=entity.z-this.previous.z,d=Math.hypot(dx,dz);
    if(dt>0){if(advanceRecoil)this.reaction.age+=dt;g.phase+=Math.min(d,.7)*Math.PI*2/(this.kind==='fox'?.82:1.65);g.speed=mix(g.speed,d/dt,1-Math.exp(-dt*20));if(d>.0001){g.dx=dx/d;g.dz=dz/d;}}
    this.previous.x=entity.x;this.previous.z=entity.z;
    const t=contactHold&&entity.state==='attack'?C.attackWindup:entity.t;
    const pose=this.kind==='fox'?sampleFoxPose(entity.state,t,this.contactYaw):sampleRobotPose(entity.state,t);
    if(entity.state==='idle'||entity.state==='approach'){pose.pelvis[1]+=Math.sin(clock*2)*.009;if(g.speed>.1)pose.pelvis[1]+=Math.cos(g.phase*2)*.012;}
    if(this.kind==='fox'&&entity.state==='dodge'){
      const d=localDirection(entity.dx,entity.dz,entity.angle),lean=Math.sin(Math.PI*clamp(entity.t/C.dodgeDuration));
      pose.pelvis[1]-=.22*lean;
      pose.chestRoll-=.55*d.x*lean;pose.chestPitch+=(.24+.38*d.z)*lean;pose.headPitch-=.18*lean;
      pose.rightHand[0]-=.18*d.x*lean;pose.rightHand[1]+=.15*lean;
      pose.swordRoll+=.70*d.x*lean;pose.leftHand[2]-=.17*d.z*lean;
    }
    const kick=baseBody(rig,entity,pose,this.reaction,deathAge);
    if(this.kind==='robot'&&['windup','strike','recover'].includes(entity.state))this.robotFeet(entity);
    else {this.plantedFeet=null;feet(rig,entity,g,this.kind==='robot');}
    if(this.kind==='fox'){
      const rh=pose.rightHand.map((v,i)=>v+(i===0?kick.x*.6:i===2?kick.z*.6:0));
      solveLimb(rig.visual,rig.right,rh,[-.85,.95,.1]);solveLimb(rig.visual,rig.left,pose.leftHand,[.8,.95,.1]);
      orient(rig.visual,rig.right.hand,pose.swordPitch,pose.swordYaw,pose.swordRoll);orient(rig.visual,rig.left.hand,0,0,0);
      rig.tail.rotation.y=-pose.chestYaw*.45+Math.sin(clock*3)*.06;rig.tail.rotation.x=kick.z*.5;rig.scarf.rotation.x=-pose.chestPitch*.5;
    }else{
      const pitch=pose.hammerPitch,hand=pose.grip;
      const poleWeight=entity.state==='windup'?smooth(t/.20):entity.state==='strike'?1:entity.state==='recover'?1-smooth((t-1.28)/(C.robotRecovery-1.28)):0;
      const armPole=[mix(-1.6,-2.4,poleWeight),mix(1.8,2.5,poleWeight),mix(.3,-.2,poleWeight)];
      solveLimb(rig.visual,rig.right,hand,armPole,poleWeight);orient(rig.visual,rig.right.hand,pitch,0,0);

      solveLimb(rig.visual,rig.left,pose.leftHand,[2.1,1.65,-.45]);orient(rig.visual,rig.left.hand,pitch*pose.brace,0,0);
    }
    rig.root.updateMatrixWorld(true);
  }
}
