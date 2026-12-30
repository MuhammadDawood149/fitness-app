// The programs that run on the graphics chip. They are written in GLSL, the chip's own language.

/** A pretend photo studio (a big lamp above, one on each side) that shiny things reflect. */
const ROOM = `
float env(vec3 r){
  float a=smoothstep(.25,.95,r.y)*.55;
  a+=smoothstep(.24,.05,abs(r.x+.62))*smoothstep(-.6,.3,r.y)*.95;
  a+=smoothstep(.12,.0,abs(r.x-.80))*smoothstep(-.8,.1,r.y)*.7;
  a+=smoothstep(.3,.0,abs(r.y+.35))*.07;
  return a;
}
`;

/** For every point of the body: follow its bones, then turn and place it on the screen. */
export const bodyPoints = (bones: number) => `#version 300 es
precision highp float;
layout(location=0)in vec3 p;
layout(location=1)in vec3 nn;
layout(location=2)in vec4 bi;
layout(location=3)in vec4 bw;
layout(location=4)in vec2 am;
uniform vec4 M[${bones * 3}];
uniform vec3 V;
uniform vec2 S;
uniform float a,k,off,sh;
out vec3 w,N,wp,r;
out vec2 ma;
out vec3 ls;
void main(){
  vec4 q=vec4(p,1);
  vec3 x=vec3(0),o=vec3(0);
  for(int i=0;i<4;i++){
    int b=int(bi[i]+.5)*3;
    x+=bw[i]*vec3(dot(M[b],q),dot(M[b+1],q),dot(M[b+2],q));
    o+=bw[i]*vec3(dot(M[b].xyz,nn),dot(M[b+1].xyz,nn),dot(M[b+2].xyz,nn));
  }
  wp=x;
  r=p;
  ma=am;
  x.y+=off;
  x*=k;
  float c=cos(a),s=sin(a);
  w=vec3(c*x.x+s*x.z,x.y,-s*x.x+c*x.z);
  N=vec3(c*o.x+s*o.z,o.y,-s*o.x+c*o.z);
  vec3 L=normalize(vec3(-.55,.85,.62)),X=normalize(cross(vec3(0,1,0),L)),Y=cross(L,X),e=w-vec3(0,1.02,0);
  ls=vec3(dot(e,X)/1.32,dot(e,Y)/1.32,-dot(e,L)/2.);
  if(sh>.5){
    gl_Position=vec4(ls,1);
    return;
  }
  float f=1./(1.-w.z*.10);
  vec2 px=V.xy+vec2(w.x,-(w.y-.07*w.z))*V.z*f;
  gl_Position=vec4(px.x/S.x*2.-1.,1.-px.y/S.y*2.,-w.z*.3,1);
}
`;

/** For every dot of the body: plaster by day, dark metal by night, sportswear, and the liquid. */
export const bodyColours = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 w,N,wp,r;
in vec2 ma;
in vec3 ls;
out vec4 fc;
uniform sampler2DShadow D;
uniform vec4 X;
uniform vec2 band;
uniform float a,sh,gd,lv,tm,sl,dk,cu,wr,wm;
${ROOM}
float shade(){
  vec3 q=ls*.5+.5;
  if(max(max(abs(ls.x),abs(ls.y)),abs(ls.z))>.97)return 1.;
  float s=0.;
  for(int i=0;i<9;i++){
    vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*2.2/1024.;
    s+=texture(D,vec3(q.xy+o,q.z-.0045));
  }
  return s/9.;
}
void main(){
  if(sh>.5){
    if(wp.y<cu||wp.y<band.x||wp.y>band.y)discard;
    fc=vec4(1);
    return;
  }
  if(gd>.5){
    float b=exp(-(w.x*w.x*7.+w.z*w.z*9.))*.20,s=(1.-shade())*.30*exp(-dot(w.xz,w.xz)*3.2);
    fc=vec4(vec3(.04,.03,.025)*(b+s),b+s)*(1.-dk);
    return;
  }
  if(wp.y<cu||wp.y<band.x||wp.y>band.y)discard;
  vec3 n=normalize(N);
  if(!gl_FrontFacing){
    vec3 c=mix(vec3(.10,.09,.085),vec3(.93,.91,.89),dk);
    fc=vec4(c,1);
    return;
  }
  vec3 L=normalize(vec3(-.55,.85,.62)),E=vec3(0,.07,.997),R=reflect(-E,n),H=normalize(L+E);
  float nl=dot(n,L),s=shade(),ao=mix(.25,1.,ma.x*ma.x),e=env(R),nv=max(dot(n,E),0.),fr=pow(1.-nv,4.);
  float key=smoothstep(-.12,1.,nl)*s,sky=.5+.5*n.y,back=pow(max(dot(n,normalize(vec3(.85,.25,-.45))),0.),1.5);
  /* plaster by day, dark metal by night */
  vec3 day=vec3(.80,.775,.755)*(key*.86+(.20+.18*sky)*ao+.16*back*ao)+vec3(1.,.97,.94)*(pow(max(dot(n,H),0.),28.)*.10*s+fr*.10*ao);
  vec3 nite=vec3(.115,.108,.104)*(key*1.1+.35*ao*sky+.10)+vec3(1.,.96,.92)*(e*.34*ao*mix(.5,1.,s)+fr*.42*ao+pow(max(dot(n,H),0.),40.)*.35*s+back*.10);
  /* sportswear: shorts, and a top for the woman */
  float y=r.y,up=.0;
  float leg=smoothstep(.0,.004,y-.655)*smoothstep(.0,.004,1.035+.012*cos(r.x*9.)-y);
  float top=smoothstep(.0,.004,y-1.165)*smoothstep(.0,.004,1.300+.075*smoothstep(.0,.075,abs(r.x))*(r.z>0.?1.:1.5)+.3*smoothstep(.070,.078,abs(r.x))-.45*smoothstep(.118,.135,abs(r.x))-y);
  float cl=ma.y<1.5?max(leg*step(ma.y,.5),top*step(.5,wm)*step(y,1.47)*smoothstep(.36,.34,ma.y)):0.;
  if(wr<.5)cl=0.;
  vec3 cd=vec3(.060,.052,.048)*(key*1.3+.45*ao*sky+.25)+vec3(fr*.10+e*.018),cn=vec3(.74,.72,.70)*(key*.85+(.12+.16*sky)*ao+.1*back);
  vec3 day2=mix(day,cd,cl),nit2=mix(nite,cn,cl);
  /* the liquid */
  float wave=(sin(wp.x*26.+tm*7.)*.008+sin(wp.x*11.-tm*5.)*.010)*sl+sin(wp.x*14.+tm*1.6)*.0018,lq=smoothstep(.0022,-.0022,wp.y-lv*1.75-wave);
  if(X.w>0.){
    float b=length(wp-X.xyz)+.012*sin(wp.y*60.+tm*3.)+.010*sin(wp.x*70.-tm*2.);
    lq=max(lq,smoothstep(.004,-.004,b-X.w));
  }
  else lq*=1.-cl;
  vec3 oil=vec3(.010,.009,.008)+vec3(1.,.97,.95)*(e*.58*mix(.3,1.,ao)+fr*.22*ao+pow(max(dot(n,H),0.),90.)*.9*s),milk=vec3(.90,.88,.86)*(key*.62+(.20+.20*sky)*ao+.12*back)+vec3(e*.08+pow(max(dot(n,H),0.),90.)*.5*s);
  vec3 c=mix(day2,nit2,dk);
  c=mix(c,mix(oil,milk,dk),lq);
  if(ma.y>1.5){
    vec3 m=vec3(.045,.040,.037)*(key+.5)+vec3(e*.55+fr*.12);
    c=mix(m,m*1.6+.05,dk);
    if(ma.y>2.5)c=mix(oil,milk,dk);
  }
  c=pow(clamp(c,0.,1.),vec3(.88));
  fc=vec4(c,1);
}
`;

/** The liquid that covers the screen covers all of it, so it only needs one big triangle. */
export const liquidPoints = `#version 300 es
in vec2 a;
void main() {
  gl_Position = vec4(a, 0, 1);
}
`;

/** The liquid: arms and drops that melt together, with the same light as the body. */
export const liquidColours = `#version 300 es
precision highp float;
out vec4 fc;
uniform vec2 screen;
uniform float D;
${ROOM}
uniform float p,t,z,al;
uniform vec2 C,ar;
uniform float rr;
float u(float a,float b,float k){
  float h=max(k-abs(a-b),0.)/k;
  return min(a,b)-h*h*k*.25;
}
float r1(float n){
  return fract(sin(n*91.7)*4375.5);
}
float fld(vec2 q){
  q-=C;
  float co=11.+rr*pow(clamp((p-.22)/.78,0.,1.),2.2);
  float d=length(q)-co;
  for(int i=0;i<10;i++){
    float n=float(i),an=ar.x+n*ar.y+(r1(n+1.)-.5)*.13,g=clamp((p-r1(n+9.)*.12)/.66,0.,1.);
    float L=co*.6+1000.*(.62+.5*r1(n+4.))*pow(g,1.7);
    vec2 e=vec2(cos(an),sin(an));
    vec2 o=vec2(dot(q,e),q.y*e.x-q.x*e.y);
    float w=clamp(o.x/max(L,1.),0.,1.);
    o.y-=(r1(n+6.)-.5)*150.*w*sin(w*4.+n+t*2.2)*min(L/500.,1.)+sin(o.x*.022-t*6.+n)*4.*w;
    float th=(10.+16.*r1(n+3.))*(1.+p)*mix(1.,.24,smoothstep(0.,.8,w))+7.*exp(-pow((w-1.)/.07,2.));
    float a=length(vec2(o.x-clamp(o.x,0.,L),o.y))-th*min(L/60.,1.);
    d=u(d,a,34.);
    float dl=length(vec2(o.x-L-34.-20.*r1(n+7.),o.y))-(3.+5.*r1(n+2.))*step(60.,L);
    d=u(d,dl,16.);
  }
  return d;
}
float hgt(vec2 q){
  float d=clamp(-fld(q)/24.,0.,1.);
  return sqrt(1.-(1.-d)*(1.-d))*24.+(sin(q.x*.021+q.y*.013+t*3.)+sin(q.y*.027-q.x*.017-t*2.3))*5.*d;
}
void main(){
  vec2 q=gl_FragCoord.xy/D;
  q.y=screen.y-q.y;
  float d=fld(q);
  if(d>1.){
    float s=exp(-d/9.)*.28*(1.-step(.99,p));
    fc=vec4(0,0,0,s*al);
    return;
  }
  float h=hgt(q);
  vec3 N=normalize(vec3(h-hgt(q+vec2(1.5,0)),-(h-hgt(q+vec2(0,1.5))),1.9));
  vec3 R=reflect(vec3(0,0,-1),N);
  float v=pow(.012+env(R)*.95+pow(1.-N.z,3.)*.08,.8);
  fc=vec4(mix(vec3(.043,.035,.031),vec3(v),z),1.)*smoothstep(1.,-.5,d)*al;
}
`;
