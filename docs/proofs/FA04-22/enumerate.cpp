#include <cstdio>
#include <cstdlib>
#include "data.h"
using I=long long;
static I y[22],x[22],nodes=0,leaves=0,hits=0;
void check(){
 ++leaves;
 I s=1024;
 for(int i=0;i<21;i++){x[idx[i]]=y[i];s-=y[i];}
 if(std::abs(s)>2048)return;
 x[21]=s;
 for(auto &r:grid){
  I val=-(1024LL<<39);
  for(int j=0;j<22;j++)val+=x[j]*r[j];
  if(std::abs(val)>TOL)return;
 }
 ++hits;for(I v:x)std::printf("%lld ",v);std::puts("");
}
void visit(int i,I left){
 ++nodes;
 I offset=C[i][21];
 for(int j=i+1;j<21;j++)offset+=C[i][j]*y[j];
 I a=C[i][i],mid=-offset/a;
 if(mid>2048)mid=2048;
 if(mid<-2048)mid=-2048;
 for(int dir=-1;dir<=1;dir+=2){
  // Truncation toward zero puts mid within one of the real zero.
  for(I v=mid+(dir==1);v>=-2048&&v<=2048;v+=dir){
   I val=std::abs(offset+a*v)-EPS;
   if(val<0)val=0;
   if(val>L||val*val>left){
    if(v==mid)continue;
    break;
   }
   y[i]=v;
   if(i)visit(i-1,left-val*val);else check();
  }
 }
}
int main(){
 visit(20,L*L);
 std::fprintf(stderr,"nodes=%lld leaves=%lld survivors=%lld\n",nodes,leaves,hits);
}
