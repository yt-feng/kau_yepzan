// Original looping travel illustrations for TikTalk. Built entirely from geometry, light and noise.
#include <cairo.h>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <algorithm>
#include <initializer_list>
#include <utility>
#include <vector>
#include <random>
#include <cstdint>
using namespace std;
using Color = uint32_t;
constexpr int W=720,H=1280;
constexpr double tau=2*M_PI;
int scene;
mt19937 engine;
double randf(){ return double(engine())/4294967296.; }
double uniform(double a,double b){ return a+randf()*(b-a); }
double clamp01(double t){return clamp(t,0.,1.);}
double ease(double x){x=clamp01(x);return x*x*(3-2*x);}
double value(int x,int y){
  uint32_t n=123859027u*x+181659313u*y; n^=n>>16; n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;
  return n/4294967296.;
}
double noise(double x,double y){
  int i=floor(x),j=floor(y);
  double a=ease(x-i),b=ease(y-j);
  return ((1-a)*value(i,j)+a*value(i+1,j))*(1-b)+((1-a)*value(i,j+1)+a*value(i+1,j+1))*b;
}
double fractal(double x,double y){
  double n=0,w=.52;
  for(int i=0;i<6;i++){
    n+=w*noise(x,y);
    double z=1.9*x+.65*y;y=2*y-.7*x;x=z;w*=.49;
  }
  return n;
}
int r(Color c){return c>>16&255;} int g(Color c){return c>>8&255;} int b(Color c){return c&255;}
Color rgb(int x,int y,int z){return 0xff000000|(clamp(x,0,255)<<16)|(clamp(y,0,255)<<8)|clamp(z,0,255);}
Color tint(Color a,double l){return rgb(r(a)+l,g(a)+l,b(a)+l);}
Color mix(Color a,Color c,double t){
 t=clamp01(t);return rgb(r(a)+(r(c)-r(a))*t,g(a)+(g(c)-g(a))*t,b(a)+(b(c)-b(a))*t);
}
vector<Color> canvas(W*H),base;
auto surface=cairo_image_surface_create_for_data(reinterpret_cast<unsigned char*>(canvas.data()),CAIRO_FORMAT_RGB24,W,H,W*4);
auto ctx=cairo_create(surface);
void source(Color c,double a=1){cairo_set_source_rgba(ctx,r(c)/255.,g(c)/255.,b(c)/255.,a);}
void stop(cairo_pattern_t* p,double u,Color c,double a){cairo_pattern_add_color_stop_rgba(p,u,r(c)/255.,g(c)/255.,b(c)/255.,a);}
void move(double x,double y){cairo_move_to(ctx,x,y);}
void line(double x,double y){cairo_line_to(ctx,x,y);}
void bez(double x,double y,double u,double v,double i,double j){cairo_curve_to(ctx,x,y,u,v,i,j);}
void stroke(Color c,double w,double a=1){source(c,a);cairo_set_line_width(ctx,w);cairo_stroke(ctx);}
void fill(Color c,double a=1){source(c,a);cairo_fill(ctx);}
void rect(double x,double y,double w,double h,Color c,double a=1){cairo_rectangle(ctx,x,y,w,h);fill(c,a);}
void path(double x,double y,double u,double v,Color c,double w=1,double a=1){move(x,y);line(u,v);stroke(c,w,a);}
void polygon(initializer_list<pair<double,double>> p,Color c,double a=1){
 bool start=true; for(auto [x,y]:p){if(start) move(x,y);else line(x,y);start=false;} fill(c,a);
}
void local(double x,double y,double s=1,double rot=0){cairo_save(ctx);cairo_translate(ctx,x,y);cairo_rotate(ctx,rot);cairo_scale(ctx,s,s);}
void end(){cairo_restore(ctx);}
void disc(double x,double y,double radius,Color c,double a=1){cairo_arc(ctx,x,y,radius,0,tau);fill(c,a);}
void oval(double x,double y,double w,double h,Color c,double a=1){local(x,y);cairo_scale(ctx,w,h);disc(0,0,1,c,a);end();}
void halo(double x,double y,double w,double h,Color c,double a=1){
 local(x,y);cairo_scale(ctx,w,h);
 auto p=cairo_pattern_create_radial(0,0,0,0,0,1);
 stop(p,0,c,a);stop(p,.23,c,a*.52);stop(p,.6,c,a*.13);stop(p,1,c,0);
 cairo_set_source(ctx,p);cairo_rectangle(ctx,-1,-1,2,2);cairo_fill(ctx);cairo_pattern_destroy(p);end();
}
void fade(int y,int z,Color first,Color last,double a=1,double f=1){
 auto p=cairo_pattern_create_linear(0,y,0,z);stop(p,0,first,a);stop(p,1,last,f);cairo_set_source(ctx,p);
 cairo_rectangle(ctx,-20,y,W+40,z-y);cairo_fill(ctx);cairo_pattern_destroy(p);
}
struct Palette{Color top,air,light,shore,low,shade;int x,y,s;};
const Palette palette[]={
 {0x090e28,0x423459,0xffb16b,0x863d4b,0x423453,0x140f25,485,650,43},
 {0x06192b,0x105965,0xfacb84,0xa86951,0x386473,0x081c2f,455,663,49},
 {0x0e1026,0x303855,0xd88b6c,0x96594b,0x39354e,0x141125,270,647,41},
 {0x151332,0x653862,0xffbf6f,0xab4558,0x51335a,0x180e2e,440,663,64},
 {0x021d2c,0x185771,0xffd398,0xa46341,0x29525a,0x041828,324,685,51},
 {0x081937,0x4a647e,0xffcc8a,0x8e915a,0x314937,0x091f2a,196,617,55},
 {0x08182b,0x2f557f,0xff9982,0x846b81,0x3a5368,0x071730,533,628,43},
 {0x001d2f,0x29616a,0xd4ede2,0x729b94,0x326663,0x041d2c,370,627,38},
 {0x080c23,0x124457,0x58daba,0x36528c,0x1d3b57,0x050d24,151,613,36},
 {0x0b0e23,0x373354,0xf2a179,0x9e4858,0x25424b,0x0a1927,465,607,48},
 {0x0a142e,0x404979,0xe47360,0x944349,0x403555,0x0c1126,193,621,33},
 {0x071830,0x265877,0xff9970,0xad4942,0x21445b,0x071a2b,232,645,52}
};
Palette p;
const Color ivory=0xffedbf, gold=0xffbd67,dark=0x091225;
void sky(){
 fade(0,400,p.top,p.air);fade(400,727,p.air,p.light);rect(0,727,W,H,p.light);
 cairo_surface_flush(surface);
 for(int y=235;y<758;y++)for(int x=0;x<W;x++){
   double u=x*.003+scene*5.,v=y*.015;
   double q=fractal(u,v);
   double clouds=ease((fractal(u+.6*q,v+q)-.45)*6)*ease((y-286.)/330.)*(1-ease((y-607.)/124.));
   auto &a=canvas[W*y+x];a=mix(a,mix(p.air,p.light,q*q*1.9),clouds*.76);
   a=tint(a,(q-.5)*24*ease((y-230.)/230.));
 }
 cairo_surface_mark_dirty(surface);
 for(int i=0;i<520;i++){
   double x=randf()*W,y=randf()*558;
   disc(x,y,uniform(.2,1.35),ivory,uniform(.15,.82)*(1-.8*ease((y-280)/260)));
 }
 if(scene!=8){
   halo(p.x,p.y,311,230,gold,.75);halo(p.x,p.y,126,126,ivory,.84);
   disc(p.x,p.y,p.s,0xffefbc);
   if(scene==10)disc(p.x+15,p.y-10,p.s-1,0xd48680);
 }
}
void ridge(double y,double height,Color ink,double seed,int step=3){
 move(-4,H);
 for(int x=-4;x<W+5;x+=step)line(x,y-height*fractal(.004*x,seed));
 line(W+5,H);fill(ink);
}
void hills(){
 for(int j=0;j<4;j++)ridge(798+j*35,166+j*15,mix(p.light,p.low,.32+.174*j),scene*7+j+.234);
}
void glow(double x,double y,double s,Color c=gold){
 halo(x,y,15*s,20*s,c,.65);disc(x,y,s*1.25,0xfff6c7);
}
void palm(double x,double y,double s,double angle=0){
 local(x,y,s,angle);
 polygon({{-9,0},{-3,-239},{4,-235},{9,0}},p.shade);
 for(int j=0;j<41;j++)path(-6,-j*5.75,6,-j*5.75-3,p.low,1,.8);
 for(int i=0;i<18;i++){
   local(0,-238,uniform(.73,1.19),uniform(-2.21,2.21));
   const int edge=i%2==0?1:-1;
   double n=uniform(75,122);
   move(0,0);bez(20*edge,-67,44*edge,-119,n*edge,-101);stroke(p.shade,3.25);
   for(int j=0;j<49;j++){
      double a=double(j)/49,t=1-a;
      double u=edge*(60*t*t*a+132*t*a*a+n*a*a*a);
      double v=-201*t*t*a-357*t*a*a-101*a*a*a;
      double h=uniform(20,37)*sin(a*M_PI);
      polygon({{u-2,v+1},{u+2,v-2},{u+h*(j%2?.35:-.42),v+h}},i%4?p.shade:p.low,.96);
   }end();
 }end();
}
void pine(double x,double y,double s,Color c){
 local(x,y,s);path(0,0,0,-100,c,2.7);
 for(int i=0;i<20;i++){
   double a=i*4-97,w=uniform(.55,1.15)*(i*.87+1);
   for(int side:{-1,1})polygon({{0,a-7},{w*side,a+uniform(3,13)},{0,a+3}},c);
 }end();
}
void woods(){
 for(int j=0;j<6;j++){
  Color c=mix(p.light,p.shade,.23+j*.145);
  for(int x=-5;x<W+5;x+=2){
    double height=759+j*55-157*fractal(.0027*x,5.2*j+.1);
    path(x,height,x,H,c,4);if(randf()<.44)pine(x,height+6,uniform(.062,.23)*(j+.8),c);
  }
  if(j<5)fade(648+j*59,795+j*47,p.light,p.light,0,.57);
 }
 pine(86,1090,3.72,p.shade);pine(654,1080,4.64,p.shade);pine(562,1130,3.2,p.shade);
}
void tents(){
 for(int i=0;i<4;i++)ridge(819+18*i,160+i*28,mix(p.light,p.shade,.46+i*.148),i+1.53);
 for(int i=0;i<12;i++){
   double s=.24+pow(i*.098,2)*1.4,w=s*89;
   for(double x=-w+uniform(0,w);x<W+w;x+=w){
     double y=778+(i*i+4*i)*1.85+15*sin(x*.008+.45*i);
     local(x,y,s);
     Color cream=mix(ivory,p.low,uniform(.16,.45));
     rect(-44,-28,88,32,p.low);rect(-42,-28,68,31,cream);
     for(int j=0;j<4;j++)rect(-38+16*j,-18,10,18,p.low,.72);
     polygon({{-49,-25},{0,-66},{47,-25}},cream);
     polygon({{-49,-25},{0,-66},{-16,-25}},0xffe8ba);
     polygon({{0,-66},{47,-25},{22,-25}},0x866061);
     path(0,-61,0,-74,p.shade,1.3);disc(0,-72,2,ivory);
     if(randf()<.55)glow(-14,-12,1.1);
     end();
   }
 }
 for(int i=0;i<3;i++){
   local(168+173*i,835+22*i,1.1+.12*i);
   path(0,0,0,-133,p.shade,4);
   path(-13,-131,13,-131,p.shade,6);
   for(int j=-1;j<=1;j++)glow(10*j,-131,1.77,0xffebbb);
   end();
 }
}
void arch(double x,double y,double w,double h,Color c){
 move(x-w,y);
 line(x-w,y-.53*h);bez(x-w,y-.84*h,x-.3*w,y-.865*h,x,y-h);
 bez(x+.3*w,y-.865*h,x+w,y-.84*h,x+w,y-.53*h);
 line(x+w,y);fill(c);
}
void tower(double x,double y,double s){
 local(x,y,s);
 for(int i=0;i<3;i++){
  double w=16-3*i,h=111-19*i;
  rect(-w,-h,w*2,h,0xab7761);rect(-w,-h,w*.83,h,0xffd99c);
  rect(-w-6,-h,2*w+12,10,0x642e34);rect(-w-8,-h,2*w+16,3,ivory);
  for(int j=-1;j<=1;j++)arch(j*w*.58,-h+29,2.5,16,p.low);
  cairo_translate(ctx,0,-h);
 }
 polygon({{-12,0},{0,-41},{12,0}},p.low);path(0,-38,0,-54,gold,2);glow(0,-54,1.8);
 end();
}
void court(){
 tower(225,789,.83);tower(495,789,.83);
 rect(235,692,250,142,0xb97954);
 for(int j=0;j<81;j++){
  double a=j*M_PI/80;
  move(360+91*cos(a),705);
  bez(360+101*cos(a),642,360+15*cos(a),615,360,596);
  stroke(mix(0x20515a,0x65bdab,.5-.45*cos(a)),5);
 }
 path(360,601,360,563,gold,3);disc(360,586,6,gold);disc(360,572,3,ivory);glow(360,561,2);
 rect(0,703,W,134,0xcb8c64);
 for(int i=-6;i<=6;i++){
   double x=360+66*i;
   rect(x-33,697,66,6,0xffdfa6);
   for(int j=0;j<4;j++)arch(x-24+16*j,698,6,12,0xffdfa6);
   arch(x,834,32,123,0xffd59c);arch(x,834,27,115,0x684149);
   arch(x,834,21,102,0x915150);arch(x,834,17,91,0x371e35);
   path(x,744,x,781,gold,1);glow(x,781,2.53);
   rect(x+29,772,7,60,0xffe3a5);
 }
 rect(0,832,W,6,ivory);
 for(int side:{-1,1}){
   local(360,836);cairo_scale(ctx,side,1);
   for(int i=0;i<6;i++){
     double u=177+i*i*8;
     double h=161+i*i*8.4,w=h*.081;
     rect(u-w,-h,2*w,h,0x864c4a);rect(u-w,-h,w*.64,h,0xffce8b);
     for(double v:{-.08,-.15,-.74,-.81,-.99})rect(u-w*1.23,h*v,w*2.46,h*.032,gold);
     polygon({{u-w,-h},{u+w,-h},{u+w+26,-h-34},{u-w,-h-7}},0x8a574a);
   }
   end();
 }
}
void window(){
 for(int i=0;i<35;i++){
   int x=i*23;int y=uniform(738,840);
   rect(x,y,26,178,p.low);
   for(int j=0;j<3;j++)glow(x+j*7+3,y+10,uniform(.32,.86));
 }
 tower(167,797,.77);
 for(int i=0;i<3;i++){
   int x=150+i*84;
   arch(x,861,72,149,p.shade);
   for(int j=-3;j<=3;j++) arch(x+14*j,852,4,69-3*j*j,gold);
   path(x,707,x,691,gold,2);disc(x,692,3,ivory);
 }
 rect(0,846,W,H,p.shade);
 for(int side:{-1,1}){
   local(360,850);cairo_scale(ctx,side,1);
   move(0,-440);bez(76,-367,270,-371,270,-139);
   line(270,0);line(395,0);line(395,-855);line(0,-855);fill(0x161328);
   for(int j=0;j<6;j++){
     move(0,-440-5*j);bez(76,-367-5*j,270+7*j,-371,270+7*j,-139);
     line(270+7*j,0);stroke(0xa76a4b,j%2?3:1);
   }
   for(int j=0;j<16;j++)for(int i=0;i<8;i++){
     double x=315+i*9,y=-j*22;
     polygon({{x-6,y},{x,y-9},{x+6,y},{x,y+9}},0x875743,.84);
   }
   end();
 }
 halo(360,406,391,270,0x805248,.24);
 for(int i=0;i<87;i++){
   double x=randf()*W,y=uniform(53,365);
   disc(x,y,uniform(.35,1.11),ivory,uniform(.11,.41));
 }
 for(int j=0;j<6;j++)rect(0,846+j*8,W,j%2?3:1,0xb9774b);
 for(int i=0;i<28;i++){
   double x=i*27;
   rect(x-1,911,3,125,0xaa6639);
   disc(x,915,9,0xbe7b4a);disc(x,915,7,0x331f26);
   for(int j=0;j<8;j++)path(x+6*cos(j*tau/8),915+6*sin(j*tau/8),x,915,gold,.54);
 }
}
void lamp(double x,double y,double s,double t){
 local(x,y-241*s,s,.049*sin(t));
 path(0,-93,0,191,0xffcb76,2.7);
 for(int i=0;i<14;i++){
   disc(0,12*i,4,0x8f5324);disc(0,12*i,2,0xffd776);
 }
 cairo_translate(ctx,0,241);
 halo(0,0,161,200,0xff9532,.75+.07*cos(3*t));
 polygon({{-43,-57},{-53,-72},{0,-110},{53,-72},{43,-57},{43,54},{52,66},{0,103},{-52,66},{-43,54}},0x502f27);
 for(int i=-3;i<=3;i++)path(0,-105,i*16,-71,gold,2);
 for(int i=-1;i<=1;i++){
   arch(i*26,54,12,108,0xffb751);arch(i*26,54,10,101,ivory);
   for(int j=-4;j<=4;j++){
    path(i*26-9,j*9-4,i*26+9,j*9+5,0x994712,.56);
    path(i*26-9,j*9+5,i*26+9,j*9-4,0x994712,.56);
   }
 }
 for(int h:{-69,-61,54,65})path(-50,h,50,h,gold,3);
 for(int j=-5;j<=5;j++){disc(j*7,75,2,gold);disc(j*7,-65,2,ivory);}
 halo(0,0,53,94,ivory,.95+.044*cos(3*t));glow(0,105,3);
 end();
}
void sailing(double x,double y,double s,double t){
 local(x,y+sin(2*t)*3*s,s,.045*sin(t));
 const Color timber=0x1a1729;
 polygon({{-107,-36},{-62,-12},{76,-15},{109,-41},{87,-7},{68,0},{-63,0},{-91,-11}},timber);
 path(-92,-19,74,-10,gold,1.32);
 path(9,-5,9,-227,timber,5);
 path(-93,-33,9,-215,timber,1);
 path(97,-28,9,-209,timber,1);
 path(9,-194,-106,-89,timber,4);
 move(-94,-98);bez(-94,-69,-68,-51,-73,-30);line(4,-45);line(4,-191);fill(0xffcd89,.87);
 move(14,-182);bez(74,-116,56,-64,80,-38);line(14,-51);fill(0xffe0a6,.92);
 for(int j=0;j<5;j++){
   path(-16*j,-185+15*j,-13*j-6,-45+j*3,0xbd6449,1,.75);
   path(20,-157+j*25,29+j*10,-143+j*25,0xc67151,.82,.65);
 }
 polygon({{10,-228},{-29,-219},{9,-214}},0x94383a);
 for(int j=0;j<5;j++)glow(-55+j*26,-19,.84);
 end();
}
void port(){
 for(int j=0;j<2;j++)for(int i=0;i<76;i++){
   double x=uniform(0,720),y=uniform(752,809)+23*j;
   rect(x,y,27,825-y,p.low);
   for(int k=0;k<4;k++)rect(x+k*7,y+6,2,5,ivory,.63);
 }
 tower(110,798,.56);
 for(int j=0;j<2;j++){
   double x=50+j*113;
   arch(x,813,42,102,p.shade);path(x,719,x,691,gold,1.5);
   glow(x,690,1.24);for(int k=-3;k<=3;k++)arch(x+k*9,805,2.5,37,gold);
 }
 for(int i=0;i<65;i++)glow(randf()*W,804,uniform(.4,1.2));
}
void oasis(){
 for(int i=0;i<6;i++){
   double y=730+i*20;
   move(-4,H);
   for(int x=-5;x<730;x++)line(x,y+27*sin(x*.007+i*3)+11*sin(.011*x+.3*i));
   line(W+4,H);fill(mix(p.light,p.shore,.32+i*.12));
 }
 for(int j=0;j<2;j++){
   double x=432+j*66;
   arch(x,846,51,97+j*31,0xe5ac75);
   rect(x-54,777-j*12,108,80,0xbf7555);rect(x-50,778-j*12,38,77,0xe99665);
   for(int k=-2;k<=2;k++)arch(x+k*18,828,6,38,p.shade);
 }
 for(int i=0;i<120;i++){
   double x=randf()*720;
   oval(x,870,uniform(20,80),uniform(22,42),mix(p.low,p.shade,randf()));
 }
 for(int j=0;j<8;j++)palm(uniform(498,745),871,uniform(.22,.49),uniform(-.17,.25));
 palm(84,870,1.04,.18);palm(187,870,.82,-.09);palm(650,858,1.12,-.16);
}
void terraces(){
 for(int j=0;j<14;j++){
   double y0=744+j*(13+j*1.18),a=j*.75;
   auto edge=[&](double x){return y0+31*sin(a*.6+x*.006)+18*sin(1.96*a+x*.011)-.052*x;};
   move(-3,H);for(int x=-3;x<=725;x++)line(x,edge(x));line(725,H);
   fill(mix(0x81753e,p.shade,j/13.));
   for(int x=-3;x<=724;x++){
     double depth=4+j*1.25+3.1*cos(.017*x+a);
     double y=edge(x);
     Color water=mix(0xffd691,0x327b77,.3+j*.045+.27*sin(x*.009+2.21*j));
     path(x,y,x,y+depth,water,1.25);
     path(x,y+depth,x+uniform(-2,2),y+depth-uniform(1,6),0xe2cf72,.75,.67);
     if(randf()<.15)path(x,y+1,x+uniform(3,13),y+1,ivory,1,.42);
   }
   if(j==5||j==9){
    double x=j==5?538:125;local(x,edge(x)+7,1+.07*(j-5));
    rect(-23,-36,51,34,0x603b31);polygon({{-33,-32},{-7,-64},{37,-33}},p.shade);
    for(int i=-1;i<=1;i++)rect(12*i-2,-27,5,14,ivory);end();
    for(int i=0;i<4;i++)pine(x+i*23+42,edge(x+i*23+42),uniform(.41,1.3),0x263828);
   }
 }
 palm(718,978,.88,-.22);
}
void alpine(){
 for(int z=0;z<5;z++){
   double x0[]={-24,585,273,477,90},y0[]={628,609,494,646,670};
   int x=int(x0[z]),y=int(y0[z]),span=z==2?341:215;
   Color ink=mix(0x73719b,p.shade,z*.14);
   auto edge=[&](double i){return y+abs(i-x)*.94+52*(fractal(i*.038,z+.45)-.6);};
   for(int i=x-span;i<=x+span;i++){
     double h=edge(i);double k=i-x;
     double valley=noise(i*.041,z*.7);
     double snow=h+(1-abs(k)/span)*(75+58*valley+35*noise(i*.18,1.3));
     double light=k>0?.8:.2;
     Color ice=mix(0x7b90b9,0xffedc5,light+.35*(valley-.44));
     path(i,h,i,925,tint(ink,28*(valley-.5)),1.6);
     path(i,h,i+k*.25,snow,ice,2.5);
   }
   move(x,y-3);line(x+16,y+65);line(x+55,y+116);line(x+99,y+210);line(x-16,y+178);
   line(x-8,y+90);line(x-17,y+65);fill(ink,.41);
 }
 for(int j=0;j<3;j++)for(int x=-6;x<=725;x+=2){
    double y=785+28*j-92*noise(.003*x,j+1.327)+40*sin(x*.0045);
    path(x,y,x,868,p.low,4);
    pine(x,y+5,uniform(.14,.33)*(j*.4+.73),mix(p.low,p.shade,.71));
 }
 for(int i=0;i<43;i++)pine(uniform(-22,113),859,uniform(.44,1.13),p.shade);
 for(int i=0;i<17;i++)pine(uniform(590,735),853,uniform(.27,1.4),p.shade);
}
void north(){
 for(int i=0;i<4;i++)ridge(815+i*27,219+11*i,mix(0x6689ae,p.shade,.14+.21*i),34+i*.784);
 for(int i=0;i<260;i++){
   double x=uniform(-4,729);pine(x,847,uniform(.09,.41)+.66*pow((x-352)/360,2),p.shade);
 }
}
void flowers(){
 Color colors[]={0xfab09c,0xc9556a,0xf4b851,0xe37063,0xffdfa9,0xc9afda};
 for(int j=0;j<4;j++){
   double y=814+67*j;
   ridge(y+92,138,mix(0x446351,p.shade,j*.24),j+98);
   for(int i=0;i<540;i++){
     double x=uniform(-5,725),h=uniform(19,53)+j*36,turn=uniform(-32,32);
     double v=y+uniform(-39,88)+24*cos(x*.008);
     move(x,v+10);bez(x,v-7,x+.5*turn,v-h+13,x+turn,v-h);stroke(mix(0x7d905a,p.low,randf()),1.3);
     if(i%4==0){
       double w=uniform(1,3)+1.5*j;
       Color c=colors[engine()%6];
       local(x+turn,v-h,1,uniform(-.6,.6));
       for(int n=0;n<6;n++){cairo_rotate(ctx,tau/6);oval(0,w*.72,w*.44,w*.87,c,.92);}
       disc(0,0,w*.45,gold);end();
     }
   }
 }
}
void houses(){
 for(int j=0;j<6;j++){
  double a=j*.77;Color ink=mix(0xad625a,p.shade,.33+j*.12);
  auto roof=[&](double x){return 671+55*j+57*sin(.007*x+a)+17*sin(x*.023+a);};
  move(-4,H);
  for(int x=-4;x<W+5;x+=2)line(x,roof(x)+29);line(W+5,H);fill(ink);
  double s=.64+j*.18;
  for(double x=-8;x<W+30;x+=uniform(31,57)*s){
    local(x,roof(x)+uniform(-9,26),s);
    rect(-19,0,39,73,tint(ink,uniform(-16,19)));
    if(randf()<.5)polygon({{-24,1},{-5,-24},{24,1}},p.shade);
    else{
      rect(-22,-3,45,6,p.shade);
      if(randf()<.48)arch(0,1,14,19,tint(ink,13));
    }
    for(int i=-1;i<=1;i++)for(int k=0;k<=2;k++){
      bool lit=randf()<.54;
      arch(i*10,21+k*17,2.75,10,lit?gold:p.shade);
      if(lit)halo(i*10,17+k*17,14,18,gold,.42);
    }end();
  }
  if(j==3)tower(456,815,.9);
 }
 pine(101,925,1.7,p.shade);pine(169,938,1.2,p.shade);
}
void lighthouse(){
 polygon({{268,948},{307,849},{431,782},{622,735},{724,682},{734,983}},p.shade);
 for(int i=0;i<150;i++){
   double x=uniform(335,757),y=854-(x-335)*.32+uniform(0,64);
   polygon({{x-25,y+96},{x-9,y},{x+7,y-10},{x+23,y+7},{x+8,y+84}},tint(p.low,uniform(-24,0)));
   polygon({{x-25,y+96},{x-9,y},{x+7,y-10},{x+3,y+8}},p.shade);
 }
 local(520,791);
 polygon({{-36,0},{-18,-163},{18,-163},{36,0}},0xd2a783);
 polygon({{-6,0},{0,-163},{18,-163},{36,0}},0x935653);
 for(int i=0;i<3;i++){double w=32-i*5,h=-27-i*48;
    polygon({{-w,h},{-w+3,h-21},{w-3,h-21},{w,h}},0x9a4240);
    arch(2,h-3,4,13,p.shade);
 }
 rect(-28,-166,56,7,p.shade);rect(-18,-204,36,38,p.shade);
 for(int i=-1;i<=1;i++)rect(i*11-4,-199,8,32,ivory);
 polygon({{-31,-199},{0,-228},{31,-199}},p.shade);
 path(0,-225,0,-244,p.shade,2);glow(0,-183,5);end();
}
int water[]={0,838,0,818,866,0,856,0,843,0,0,898};
struct Wave { double a,b,c,d;};
Wave ripples[H];
void prepare(){
 engine.seed(11000+scene*1197);p=palette[scene];
 sky();
 if(scene!=8&&scene!=6)hills();
 switch(scene){
   case 0:tents();break;
   case 1:court();break;
   case 2:window();break;
   case 3:port();break;
   case 4:oasis();break;
   case 5:terraces();break;
   case 6:alpine();break;
   case 7:woods();break;
   case 8:north();break;
   case 9:flowers();break;
   case 10:houses();break;
   case 11:lighthouse();break;
 }
 cairo_surface_flush(surface);
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
  auto &a=canvas[W*y+x];
  const double q=fractal(.024*x,y*.024);
  a=tint(a,(q-.52)*16*ease((y-311.)/229.)+uniform(-3.5,3.5));
  a=mix(a,p.top,.42*(1-ease((y-260)/312.)));
 }
 for(auto &a:ripples)a={randf()*tau,randf()*tau,randf()*tau,randf()*tau};
 cairo_surface_mark_dirty(surface);
 base=canvas;
}
void reflect(double t){
 const int horizon=water[scene];
 if(!horizon)return;
 cairo_surface_flush(surface);
 int ship=scene==3;
 for(int y=horizon;y<H;y++){
   double depth=(y-horizon)/double(H-horizon);
   double wobble=scene==1?.23:1;
   auto w=ripples[y];
   double wave=sin(t+w.a)*.54+sin(2*t+w.b)*.3+cos(t+w.c)*.16;
   int off=int((7+depth*41)*wave*wobble);
   int q=clamp(int(horizon-(y-horizon)*.89+(16+depth*59)*wave*wobble),1,horizon-1);
   Color shade=mix(p.low,p.shade,depth*1.25+.28);
   double reflection=(.56+.22*wave)*clamp01(1-depth*1.14);
   double l=(7+depth*20)*wave*wobble;
   for(int x=0;x<W;x++){
     int source=clamp(x+off,0,W-1);
     auto &pixel=canvas[y*W+x];
     pixel=tint(mix(shade,canvas[q*W+source],reflection),l);
   }
   if(scene==1){
     if((y-horizon)%36==0)for(int x=0;x<W;x++)canvas[y*W+x]=mix(canvas[y*W+x],ivory,.5);
     continue;
   }
   if(scene==8)continue;
   double cx=p.x+(35+depth*99)*sin(2*t+w.d);
   int len=(2+w.b*1.76+depth*21);
   for(int x=int(cx-len);x<cx+len;x++)if(x>=0&&x<W){
     auto &pixel=canvas[y*W+x];pixel=mix(pixel,ivory,max(0.,sin(t+w.b))*.66*(1-depth));
   }
 }
 cairo_surface_mark_dirty(surface);
 if(scene==1){
  for(int x=-5;x<=5;x++)path(360+x*68,838,360+x*182,1260,ivory,.9,.55);
 }else if(scene==4){
  for(int j=0;j<34;j++){
   double x=uniform(0,720),y=uniform(880,1037);
   oval(x,y,uniform(5,16),uniform(1,3),p.shade,.85);
   if(j%3==0)glow(x,y-2,1.27+.43*cos(t+j),0xff8c63);
  }
 }
 if(ship){
  sailing(322,834,1.06,t);sailing(551,852,.48,t+.85);
 }
}
void stars(double t){
 for(int i=0;i<42;i++){
   double x=randf()*W,y=uniform(65,500),f=pow(.5+.5*sin(t*(i%3+1)+i),3);
   if(scene==2&&y>270)continue;
   halo(x,y,8,8,ivory,.53*f);disc(x,y,.82,ivory,.9*f);
   if(i%5==0){path(x-3,y,x+3,y,ivory,.74,f);path(x,y-5,x,y+5,ivory,.78,f);}
 }
}
void flock(double t){
 double x=990-1250*t/tau;
 double y=525+62*sin(t);
 for(int i=0;i<9;i++){
   double scale=uniform(.48,1.13);
   double w=8*sin(16*t+i*.61);
   local(x+26*i+randf()*10,y+(i%2?-1:1)*i*8+7*cos(2*t+i),scale);
   move(-16,w);bez(-11,w-4,-4,-7,0,0);bez(4,-7,11,w-4,16,w);stroke(p.shade,1.76,.95);end();
 }
}
void ribbon(double t){
 for(int k=0;k<3;k++){
   for(int x=-3;x<W+4;x+=3){
     double d=sin(.008*x+t+.84*k);
     double y=533+68*d+22*sin(.016*x-t)+28*k;
     double v=noise(.034*x+k,tau*.53+sin(t)*.45);
     double h=157+v*103+31*d;
     double a=(.17+.47*v*v)*(.65+.23*d+.08*sin(t*2));
     Color light=k==0?0xa1b2ff:k==1?0x6af8ef:0x82ffbd;
     double dx=41*sin(.006*x+.64*k+t);
     for(int j=0;j<27;j++){
      double f=j/27.;
      path(x+f*dx,y-f*h,x+(f+.04)*dx,y-(f+.04)*h,light,3.85,a*pow(1-f,3));
     }
   }
 }
}
void bloom(double t){
 if(scene==2){
   lamp(461,633,.93,t);lamp(243,568,.53,t+.84);
 }
 if(scene==8)ribbon(t);
 if(scene==11){
   double tilt=.11+.037*sin(t);
   local(520,608,1,tilt);
   double a=.08+.23*pow(.5+.5*cos(t*2),2);
   polygon({{0,-5},{-648,-77},{-648,69},{0,5}},ivory,a);end();
   halo(520,608,113,79,ivory,a+.2);
 }
 if(scene==0||scene==1||scene==3||scene==4||scene==5||scene==11)flock(t);
 if(scene==7)for(int j=0;j<13;j++){
    double x=uniform(0,720)+90*cos(t+j*.408);
    halo(x,uniform(681,925),uniform(140,340),uniform(14,64),0xcefcf9,.18);
 }
 if(scene==6||scene==7||scene==8){
   for(int i=0;i<214;i++){
    double x=randf()*W+35*sin(t*2+i),y=fmod(randf()+t/tau,1.)*1290;
    double s=uniform(.5,2.53);
    disc(x,y,s,0xfefeff,.53*ease((y-81)/240.));
   }
 }else{
   for(int i=0;i<(scene==9?97:41);i++){
    double x=uniform(-10,730)+24*sin(t+i),y=uniform(550,1038)+43*cos(t+i*.32);
    double a=pow(.5+.5*sin(2*t+i*.92),2);
    double s=(scene==9?1.81:1.2)*uniform(.35,1.62);
    if(scene==9&&i%2==0){
     local(x,y,1,t*i);oval(0,0,s*.98,s*2,0xffc5ae,a);end();
    }else{
     halo(x,y,8*s,8*s,0xffcc67,.63*a);disc(x,y,s,0xffefab,a);
    }
   }
 }
}
void frame(double t){
 engine.seed(672+scene);
 cairo_surface_flush(surface);copy(base.begin(),base.end(),canvas.begin());cairo_surface_mark_dirty(surface);
 stars(t);reflect(t);bloom(t);
 fade(938,H,0x030917,0x030917,0,.96);fade(0,228,0x030917,0x030917,.24,0);
 cairo_surface_flush(surface);
}
int main(int argc,char **argv){
 if(argc!=2)return 2;
 scene=atoi(argv[1]);if(scene<0||scene>=12)return 2;
 prepare();
 for(int i=0;i<240;i++){
  frame(tau*i/240.);
  if(fwrite(canvas.data(),sizeof(Color),canvas.size(),stdout)!=canvas.size())return 3;
 }
 return 0;
}
