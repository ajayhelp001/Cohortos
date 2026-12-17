import { useEffect, useRef, useState } from 'react';
import { Video, VideoOff } from 'lucide-react';
import { api } from '../shared/request';
import { subtle } from '../students/admission-fields';

type Props={paperId:string;studentId:string;deadline:string;viewer?:boolean};
type Signal={channel?:string;offer?:string;answer?:string};

async function description(peer:RTCPeerConnection,offer:boolean){
  await peer.setLocalDescription(offer?await peer.createOffer():await peer.createAnswer());
  for(let i=0;i<40&&peer.iceGatheringState!=='complete';i++)
    await new Promise(resolve=>setTimeout(resolve,100));
  return peer.localDescription!.sdp;
}

export function LiveCamera({paperId,studentId,deadline,viewer=false}:Props){
  const video=useRef<HTMLVideoElement>(null);
  const [active,setActive]=useState(false);
  const [status,setStatus]=useState('');
  useEffect(()=>{
    if(!active)return;
    let stream:MediaStream|undefined;
    let peer:RTCPeerConnection|undefined;
    let channel:string|undefined;
    let stopped=false;
    let timer:ReturnType<typeof setTimeout>;
    const send=(action:string,sdp?:string)=>api<Signal>('papers/camera','POST',{action,paperId,studentId,channel,sdp});
    function stop(){
      if(stopped)return;
      stopped=true;
      clearTimeout(timer);
      peer?.close();
      stream?.getTracks().forEach(track=>track.stop());
      if(video.current)video.current.srcObject=null;
      if(channel)void send('close').catch(()=>{});
    }
    function fail(){
      if(stopped)return;
      stop();setActive(false);
      setStatus(viewer?'Live connection ended. Check the student camera and network.':'Camera stopped. Check browser permission and connectivity.');
    }
    function connect(){
      const connection=new RTCPeerConnection();
      connection.onconnectionstatechange=()=>{
        if(stopped||peer!==connection)return;
        if(connection.connectionState==='failed')fail();
        if(connection.connectionState==='connected')setStatus(viewer?'Live':'Faculty is viewing your camera');
      };
      return connection;
    }
    async function poll(){
      if(stopped)return;
      const signal=await send('poll');
      if(stopped)return;
      if(viewer){
        if(signal.channel!==channel)throw Error();
        if(signal.answer&&peer&&!peer.remoteDescription)
          await peer.setRemoteDescription({type:'answer',sdp:signal.answer});
      }else if(signal.channel!==channel){
        peer?.close();peer=undefined;
        channel=signal.channel;
        setStatus('Camera ready');
        if(channel&&signal.offer&&stream){
          peer=connect();
          stream.getTracks().forEach(track=>peer?.addTrack(track,stream!));
          await peer.setRemoteDescription({type:'offer',sdp:signal.offer});
          const answer=await description(peer,false);
          if(!stopped)await send('answer',answer);
        }
      }
      if(!stopped)timer=setTimeout(()=>poll().catch(fail),3000);
    }
    async function start(){
      setStatus(viewer?'Waiting for student camera…':'Allow camera access to continue');
      if(viewer){
        channel=crypto.randomUUID();
        peer=connect();
        peer.addTransceiver('video',{direction:'recvonly'});
        peer.ontrack=event=>{if(video.current&&!stopped)video.current.srcObject=event.streams[0];};
        const offer=await description(peer,true);
        if(stopped)return;
        await send('offer',offer);
      }else{
        stream=await navigator.mediaDevices.getUserMedia({video:{width:320,height:240,frameRate:10},audio:false});
        if(stopped){stream.getTracks().forEach(track=>track.stop());return;}
        stream.getVideoTracks()[0].onended=fail;
        if(video.current)video.current.srcObject=stream;
        setStatus('Camera ready');
      }
      await poll();
    }
    const expiry=setTimeout(()=>{stop();setActive(false);setStatus('Attempt ended');},Math.max(0,Date.parse(deadline)-Date.now()));
    void start().catch(fail);
    return ()=>{clearTimeout(expiry);stop();};
  },[active,viewer,paperId,studentId,deadline]);
  return <div className="grid min-w-0 justify-items-start gap-2 py-2">
    {!viewer&&<p className="text-xs text-slate-600">Your teacher can view live video during this attempt. Audio and recording are off.</p>}
    <button type="button" className={subtle} onClick={()=>{setStatus('');setActive(!active);}}>
      {active?<VideoOff size={15} className="mr-2 inline"/>:<Video size={15} className="mr-2 inline"/>}
      {active?'Stop video':viewer?'View live':'Enable camera'}
    </button>
    <video ref={video} muted playsInline autoPlay className={active?'aspect-video w-full max-w-xs rounded-xl bg-slate-950 object-contain':'hidden'}/>
    <span className="text-xs" role="status">{status}</span>
  </div>;
}
