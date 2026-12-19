import { MISSIONS } from './operations.js';

// Coordenadas físicas de los edificios, los accesos y las zonas de trabajo.
// Cada frente tiene una boca libre y una vía de aproximación al paso sur.
const layouts={
  cibeles:{
    blocks:[[-27,-23,18,22,14,'BUENAVISTA'],[27,-23,20,20,15,'','palace'],[-29,19,16,14,9,'BANCO DE ESPAÑA'],[30,19,14,14,12,'LINARES'],[0,-6,9,9,3,'','fountain']],
    lanes:[['Recoletos',0,-32,14,4],['Alcalá',-33,0,4,12],['Retiro',33,0,4,13]],
    gates:[[-16,4],[16,5.5]],route:['0','0','01','02','102'],
    cars:[['police',-10,-9,.45],['taxi',11,-13,-.25],['van',-23,-4,1.3],['taxi',23,6,1.63],['ambulance',18,22,-.3]],
    spots:[[-10,1],[9,0],[-18,4],[19,4],[-8,-15],[8,-13]],
    goal:[['Refugio',-12,0,4]],density:1.04
  },
  hospital:{
    blocks:[[-26,-24,20,21,12,'URGENCIAS'],[26,-24,20,21,18,'HOSPITAL CENTRAL'],[0,-19,10,14,6,'TRIAJE'],[-27,18,17,14,8,'FARMACIA'],[30,20,14,12,8,'CLÍNICA']],
    lanes:[['Oeste',-33,0,4,12],['Urgencias',-10,-32,7,5],['Clínica',33,1,4,11],['Norte',10,-32,7,5]],
    gates:[[-17,-9],[17,-10]],route:['13','02','123','013','0123'],
    cars:[['ambulance',-19,-4,1.1],['ambulance',20,-5,-1.13],['ambulance',-14.9,10.5,0],['van',8,-16,.1],['police',26,5,1.6]],
    spots:[[-21,4],[22,4],[-11,-12],[10,-5],[2,-7]],
    goal:[['Triaje A',-16,1,5],['Triaje B',16,2,5]],density:.95
  },
  metro:{
    blocks:[[-31,-3,11,57,7,'','wall'],[31,-3,11,57,7,'','wall'],[-8,-18,4.8,29,3.8,'','train'],[8,-18,4.8,29,3.8,'','train'],[-22,16,3,14,5,'','column'],[22,16,3,14,5,'','column']],
    lanes:[['Vía 1',-17,-32,9,4],['Túnel',0,-32,8,4],['Vía 2',17,-32,9,4],['Vestíbulo',-22,2,3,6]],
    gates:[[-15,-4],[15,-4],[0,-12]],route:['1','02','13','302','0123'],
    cars:[],spots:[[-16,2],[13,-6],[2,-8],[-1,0]],
    goal:[['Cuadro A',-15,4,5],['Cuadro B',15,4,5]],density:1.02
  },
  industria:{
    blocks:[[-26,-25,19,17,10,'CALDERAS'],[26,-23,18,21,11,'PLANTA ESTE'],[-12,-5,7,8,7,'','silo'],[13,-3,7,8,7,'','silo'],[0,-21,6,6,5,'','silo'],[-27,17,14,12,6,'TALLER']],
    lanes:[['Calderas',-33,-10,5,8],['Norte',-9,-32,10,4],['Planta',33,-4,5,12],['Carga',32,15,5,6]],
    gates:[[-21,6],[9,-19]],route:['12','03','210','132','0321'],
    cars:[['firetruck',-24,0,1.56],['police',6,-12,.2],['van',24,6,1.6],['suv',-10,17,.4]],
    spots:[[-20,4],[18,10],[-5,1],[5,4]],
    goal:[['Gas',-18,-10,4],['Fuel',0,-11,4],['Vapor',18,4,4]],density:.96
  },
  puerto:{
    blocks:[[-26,-24,16,12,3,'','container'],[-23,-10,17,5,5.5,'','container'],[25,-18,18,6,5,'','container'],[12,-24,5,17,3,'','container'],[25,1,15,5,3,'','container'],[-27,17,8,8,21,'','colom'],[30,19,13,11,8,'ADUANA']],
    lanes:[['Lonja',-33,2,4,10],['Aduana',33,8,4,6],['Grúa',-7,-32,13,4],['Dársena',33,-7,4,9]],
    gates:[[-17,2],[13,-9]],route:['20','31','012','103','2031'],
    cars:[['van',-7,-13,.45],['suv',21,9,1.56],['police',-21,6,1.3]],
    spots:[[-13,3],[15,3],[7,-9],[-6,-7]],
    goal:[['Babor',-11,10,0],['Estribor',11,10,0]],density:1
  },
  barrio:{
    blocks:[[-29,-25,13,17,10,'PLAZA MAYOR'],[-13,-24,8,14,11,'ALBA'],[15,-25,13,16,15,'JARDINES'],[31,-12,9,20,11,''],[-25,-5,14,8,6,'PATIO'],[15,-6,11,8,6,'PORTAL 3'],[-29,17,15,15,8,'REFUGIO'],[30,18,14,15,10,'']],
    lanes:[['Plaza',-33,-13,4,4],['Patio',-33,4,5,6],['Refugio',33,5,4,6],['Jardines',1,-32,12,4],['Azoteas',24,-31,3,6]],
    gates:[[-9,-9],[22,3],[-20,6]],route:['03','124','213','403','12304'],
    cars:[['taxi',-11,1,1.3],['sedan',21,-13,1.4],['van',-4,-19,0],['police',11,3,.2]],
    spots:[[-18,4],[-8,-9],[16,5],[4,-8]],
    goal:[['Portal 1',-21,2,6],['Portal 2',-3,-12,6],['Portal 3',19,3,6]],density:.99
  },
  base:{
    blocks:[[-27,-25,16,18,7,'ARCHIVO'],[25,-22,19,16,10,'ARSENAL'],[-19,-4,11,7,4,'','bunker'],[21,0,9,7,4,'','bunker'],[0,-19,10,5,4,'','bunker'],[-28,19,14,14,6,'GARITA'],[30,17,11,15,8,'RADIO']],
    lanes:[['Archivo',-33,-10,4,8],['Garita',-32,5,5,7],['Arsenal',33,-8,4,8],['Pista',10,-32,7,4],['Barracón',-10,-32,7,4]],
    gates:[[-10,-7],[11,-10],[22,6]],route:['34','02','124','213','40213'],
    cars:[['van',-11,-20,0],['police',-9,1,.25],['suv',9,0,-.3],['van',19,-10,1.6]],
    spots:[[-14,3],[-13,-11],[13,4],[17,7]],
    goal:[['Archivo',-15,-11,5],['Antena',19,8,5]],density:1.06
  },
  aeropuerto:{
    blocks:[[-29,-21,14,21,9,'TERMINAL 1'],[28,-24,17,18,13,'TERMINAL 2'],[-29,15,15,19,6,'CARGA'],[29,16,15,20,6,'HANGAR']],
    lanes:[['T1',-33,-2,4,10],['Pista',0,-32,15,5],['T2',33,-6,4,13],['Carga',17,-32,3,4],['Hangar',-18,-32,4,4]],
    gates:[[-13,-12],[15,-16],[18,4]],route:['13','02','412','2013','42031'],
    cars:[['firetruck',-17,-7,0],['ambulance',19,-9,.4],['van',-11,1,0],['police',13,3,.2]],
    spots:[[-17,1],[17,-2],[6,0],[-6,-7]],
    goal:[['Umbral',-11,5,4],['Cruce',0,-8,4],['Cabecera',13,-13,4]],density:1.13
  },
  cordon:{
    blocks:[[-24,-23,12,24,7,'PEAJE'],[25,-23,11,24,7,'CONTROL'],[0,-17,5,13,4,'','bunker'],[-28,12,10,6,3,'','container'],[28,12,10,6,3,'','container']],
    lanes:[['Peaje',-11,-32,10,4],['Control',11,-32,10,4],['Rampa O',-33,-2,4,12],['Rampa E',33,0,4,12],['Retaguardia',-33,20,4,6]],
    gates:[[-13,-7],[13,-7],[17,6]],route:['01','23','021','431','40213'],
    cars:[['van',-22,2,1.5],['taxi',22,4,1.45],['suv',-8,-10,.4],['sedan',9,-11,-.3],['police',-14,22,1.45]],
    spots:[[-12,-3],[11,1],[7,4],[-19,6]],
    goal:[['Salida',0,24,3]],density:1.12
  },
};
export function buildDistricts(maps) {
  const base=maps.encrucijada;
  for(const [id,l] of Object.entries(layouts)){
    const index=MISSIONS.findIndex(m=>m.id===id),m=MISSIONS[index];
    const buildings=l.blocks.map(([cx,cz,w,d,h,sign,model],i)=>({
      id:id+'-'+i,cx,cz,w,d,h,model,sign,style:['office','concrete','brick'][i%3],
      signColor:['#80fbfc','#ffcc5c','#ff7162'][i%3]
    }));
    const spawnZones=l.lanes.map(([name,x,z,w,d],i)=>({
      id:id+'-lane-'+i,name,x,z,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,weight:1
    }));
    const vehicles=l.cars.map(([type,x,z,rot],i)=>{
      const v=base.vehicles.find(a=>a.type===type);
      return {...v,id:'car-'+i,x,z,rot,burning:false};
    });
    const grates=l.gates.map(([x,z],i)=>({id:'escape-'+i,x,z,label:'BOCA '+(i+1),open:false,seal:100,spawnTimer:0}));
    const sniperPosts=base.sniperPosts.map((p,i)=>({...p,x:i?13.8:-11.8,z:i?13.5:-12.5}));
    const squadRoster=base.squadRoster.map(s=>{
      const post=sniperPosts.find(p=>p.id===s.postId);
      return post?{...s,x:post.x,z:post.z}:{...s};
    });
    const barrels=id==='metro'?[]:[[-6,-5],[16,6],[-20,1],[6,-24],[-6,-25],[23,-5]]
      .filter(([x,z])=>!buildings.some(b=>Math.abs(x-b.cx)<b.w/2+1&&Math.abs(z-b.cz)<b.d/2+1))
      .map(([x,z],i)=>({id:'drum-'+i,x,z,alive:true,hp:28}));
    maps[id]={...base,id,name:m.name+' · '+m.place,shortName:m.place,subtitle:m.objective,
      buildings,spawnZones,route:l.route,goal:l.goal,vehicles,grates,barrels,sniperPosts,squadRoster,
      civSpots:l.spots.map(([x,z])=>({x,z})),initialFires:[],trafficLights:id==='cibeles'?base.trafficLights:[],
      streetLamps:base.streetLamps.filter(p=>!buildings.some(b=>Math.abs(p.x-b.cx)<b.w/2+.5&&Math.abs(p.z-b.cz)<b.d/2+.5)),
      initialBarricades:base.initialBarricades.slice(0,2),
      zombieSpawnMult:l.density,theme:id,camDefault:{...base.camDefault,yaw:.14,dist:72,z:3.5},
      radioIntro:[m.objective,'Selecciona una escuadra y pulsa el objetivo para enviar ayuda.']
    };
  }
}
