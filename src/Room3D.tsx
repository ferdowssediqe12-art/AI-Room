'use client';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import { useRef } from 'react';
import * as THREE from 'three';

function Human({position,color,turning=false}:{position:[number,number,number],color:string,turning?:boolean}){
 const group=useRef<THREE.Group>(null); const left=useRef<THREE.Mesh>(null); const right=useRef<THREE.Mesh>(null);
 useFrame(({clock})=>{const t=clock.elapsedTime;if(group.current){group.current.position.y=position[1]+Math.sin(t*1.2+(turning?1:0))*.018;group.current.rotation.y=turning?Math.sin(t*.4)*.12:Math.PI*.0;}if(left.current)left.current.rotation.z=.08+Math.sin(t*1.5)*.025;if(right.current)right.current.rotation.z=-.08-Math.sin(t*1.5)*.025;});
 return <group ref={group} position={position}>
  <mesh castShadow position={[0,1.48,0]}><capsuleGeometry args={[.25,.55,6,12]}/><meshStandardMaterial color={color} roughness={.78}/></mesh>
  <mesh castShadow position={[0,2.02,0]}><sphereGeometry args={[.19,24,24]}/><meshStandardMaterial color="#c99f82" roughness={.82}/></mesh>
  <mesh position={[0,2.08,.16]}><boxGeometry args={[.22,.075,.08]}/><meshStandardMaterial color="#242b30"/></mesh>
  <mesh ref={left} castShadow position={[-.34,1.48,0]} rotation={[0,0,.08]}><capsuleGeometry args={[.075,.48,5,10]}/><meshStandardMaterial color="#c99f82"/></mesh>
  <mesh ref={right} castShadow position={[.34,1.48,0]} rotation={[0,0,-.08]}><capsuleGeometry args={[.075,.48,5,10]}/><meshStandardMaterial color="#c99f82"/></mesh>
  <mesh castShadow position={[-.13,.65,0]}><capsuleGeometry args={[.095,.72,5,10]}/><meshStandardMaterial color={color}/></mesh>
  <mesh castShadow position={[.13,.65,0]}><capsuleGeometry args={[.095,.72,5,10]}/><meshStandardMaterial color={color}/></mesh>
  <mesh position={[-.13,.12,.08]}><boxGeometry args={[.19,.12,.38]}/><meshStandardMaterial color="#252a2e"/></mesh>
  <mesh position={[.13,.12,.08]}><boxGeometry args={[.19,.12,.38]}/><meshStandardMaterial color="#252a2e"/></mesh>
 </group>;
}
function Scene(){
 return <>
  <color attach="background" args={['#121b1d']}/><fog attach="fog" args={['#121b1d',9,22]}/>
  <ambientLight intensity={1.2}/><directionalLight position={[4,8,5]} intensity={2.2} castShadow shadow-mapSize={[1024,1024]}/><pointLight position={[-4,3,-3]} intensity={1.3} color="#c4d9cf"/>
  <mesh receiveShadow rotation={[-Math.PI/2,0,0]} position={[0,-.04,0]}><planeGeometry args={[12,10]}/><meshStandardMaterial color="#777d78" roughness={.9}/></mesh>
  {[[-5,2.2,0, .12,4.4,10],[5,2.2,0,.12,4.4,10],[0,2.2,-5,10,4.4,.12],[0,4.4,0,10,.12,10]] .map((v,i)=><mesh key={i} position={[v[0],v[1],v[2]]}><boxGeometry args={[v[3],v[4],v[5]]}/><meshStandardMaterial color="#9aaea6" transparent opacity={i===3?.22:.16} roughness={.35} metalness={.15}/></mesh>)}
  <mesh position={[0,.45,-1.8]} castShadow><boxGeometry args={[2.2,.12,.9]}/><meshStandardMaterial color="#6d6559"/></mesh>
  <mesh position={[0,.22,-1.8]}><boxGeometry args={[.12,.45,.12]}/><meshStandardMaterial color="#494b48"/></mesh>
  <Human position={[-1.35,0,.35]} color="#435d57"/><Human position={[1.35,0,-.15]} color="#555b68" turning/>
  <ContactShadows position={[0,0,0]} opacity={.35} scale={12} blur={2.5}/>
  <OrbitControls makeDefault target={[0,1.2,0]} minDistance={4} maxDistance={13} maxPolarAngle={Math.PI/2.05}/>
 </>;
}
export default function Room3D(){return <Canvas shadows camera={{position:[7,5,8],fov:42}} dpr={[1,1.6]}><Scene/></Canvas>}
