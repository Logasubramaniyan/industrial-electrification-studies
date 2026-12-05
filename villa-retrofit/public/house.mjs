// Axonometric equipment illustration in site coordinates.
export function drawHouse(canvas) {
  const g=canvas.getContext("2d");
  const project=([x,y,z])=>[310+(x-y)*23,227+(x+y)*9-z*24];
  function face(points,fill,stroke="#92b9a2"){
    g.beginPath();points.map(project).forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1.5;g.stroke();
  }
  function box(x,y,z,w,d,h,colors){
    face([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],colors[0]);
    face([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]],colors[1]);
    face([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],colors[2]);
  }
  box(-6,-4,-.3,12,8,.3,["#3b5f49","#486b55","#66826a"]);
  for(let x=-6;x<=6;x++) face([[x,-4,0],[x,4,0],[x+.015,4,0]],"#728b70","#738b70");
  box(-4,-2,0,8,4,3.8,["#93b7a3","#c0d0aa","#bfd3bb"]);
  face([[4,-2,3.8],[4,2,3.8],[4,0,5.7]],"#a4c0a7");
  face([[-4.3,0,5.8],[4.3,0,5.8],[4.3,2.4,3.55],[-4.3,2.4,3.55]],"#3c6259");
  face([[-4.3,-2.4,3.55],[4.3,-2.4,3.55],[4.3,0,5.8],[-4.3,0,5.8]],"#739384");
  for(let x=-3.85;x<3.6;x+=1.25)for(let y=.12;y<1.9;y+=1){
    const p=(a,b)=>[a,b,5.85-b*.94];
    face([p(x,y),p(x+1.15,y),p(x+1.15,y+.87),p(x,y+.87)],"#214e50","#a7d0bc");
  }
  for(const x of [-3.45,-1.85,1.3,2.5])face([[x,2.01,1.3],[x+1,2.01,1.3],[x+1,2.01,2.9],[x,2.01,2.9]],"#416d65","#eef1d9");
  face([[-.35,2.02,0],[.75,2.02,0],[.75,2.02,2.7],[-.35,2.02,2.7]],"#648273");
  box(4.1,-.8,0,.7,1.5,2.0,["#d7e1b5","#acbfa6","#edf2ce"]);
  box(4.15,1.0,0,.85,1.2,1.2,["#9cb7a3","#c8d6bc","#e1e9d2"]);
  g.strokeStyle="#cbe69f";g.fillStyle="#e0edba";g.font="13px Consolas, monospace";
  function label(p,x,y,s){let [a,b]=project(p);g.beginPath();g.moveTo(a,b);g.lineTo(x-9,y+8);g.lineTo(x+65,y+8);g.stroke();g.fillText(s,x,y);}
  label([0,1,5],195,70,"SOLAR PV");label([4.7,-.3,2],490,184,"BATTERY");label([5,1.6,1],443,286,"HEAT PUMP");
}
