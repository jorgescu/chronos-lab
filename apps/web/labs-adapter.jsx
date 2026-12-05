import React,{useLayoutEffect,useRef} from "react";
import {TracePlayer,EventList} from "./vendor/labs-ui/core.js";
import "./vendor/labs-ui/styles.css";
export function ReplayControls({player,events,unit}) {
  const box=useRef(null);
  useLayoutEffect(()=>{
    const widget=TracePlayer(box.current,player,{describe(index){
      return "t = "+(events[index]?.time??0).toLocaleString("en-US")+" "+unit;
    }});
    return ()=>widget.destroy();
  },[player,events,unit]);
  return <div ref={box} className="replay"/>;
}
export function EventRows({events,start,selected,player}){
  const body=useRef(null);
  useLayoutEffect(()=>{
    const reader={length:events.length,at(i){
      const e=events[i];return {id:String(i),cells:[e.time.toLocaleString("en-US"),e.taskId+"#"+e.seq,e.event.replaceAll("_"," "),e.reason]};
    }};
    EventList(body.current,reader,{start,end:start+12,selected},index=>player.dispatch({type:"seek",index}));
  },[events,start,selected,player]);
  return <tbody ref={body}/>;
}
