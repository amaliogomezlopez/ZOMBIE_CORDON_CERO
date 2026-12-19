// Orden de la campaña. El reproductor y los subtítulos comparten el mismo guion.
export const ACTS = ['Los que quedan', 'Frecuencia fantasma', 'La última orden'];
export const MISSIONS = [
  {
    id:'cibeles', name:'Plaza de Cibeles', place:'Plaza de Cibeles', hour:'06:42', act:0,
    objective:'Abre el refugio junto a la fuente y evacúa a 4 civiles por el paso sur.', end:'Compuertas cerradas',
    secondary:'Evacúa a 12 civiles', gold:'Conserva el 80 % del paso',
    story:[
      ['Central','Hace seis horas que perdimos el contacto con el distrito norte. Hace dos que dejaron de responder los hospitales.'],
      ['Central','Bravo, ocupad la plaza de Cibeles. Hay cuatro vecinos atrapados al otro lado de la fuente.'],
      ['Ruiz','Mi sargento… ¿usted está viendo lo mismo que yo? ¡Vienen por todo el paseo!'],
      ['Navarro','Trillo, cubre el norte. Dejad libre el paso sur. Cuando cruce el último, cerrad las compuertas.'],
      ['Central','Cuatro golpes en la puerta. Era la señal de los vecinos. Ya están dentro. Bravo, os necesitan en la avenida.']
    ]
  },
  {
    id:'corredor', name:'Avenida Larga', place:'Paseo marítimo', hour:'08:15', act:0,
    objective:'Acompaña al último blindado hasta la línea C.', end:'Convoy a salvo',
    secondary:'Evacúa a 18 civiles', gold:'Mantén el blindado al 70 %',
    story:[
      ['Central','Los que cruzaron la plaza se han quedado sin salida. Tres líneas de sacos separan el paseo del puente.'],
      ['Ruiz','El conductor lleva el brazo en cabestrillo. Dice que puede conducir si alguien le cubre.'],
      ['Central','Los corredores saltan por encima de los coches. Abandonad cada línea antes de que os envuelvan.'],
      ['Navarro','En la última oleada, pegados al blindado. Si nos alejamos, el conductor parará. Que llegue a la línea C.'],
      ['Ruiz','El conductor no ha soltado el volante. En su bolsillo llevaba una pulsera roja del Hospital Central.']
    ]
  },
  {
    id:'hospital', name:'Hospital Central', place:'Urgencias', hour:'10:06', act:0, boss:'Celador',
    objective:'Atiende los dos puestos de triaje y abate al Celador.', end:'Ambulancias en ruta',
    secondary:'Evacúa a 14 civiles', gold:'Termina sin perder soldados',
    story:[
      ['Central','La entrada de urgencias sigue abierta. Dentro hay dos salas con pacientes que no pueden caminar.'],
      ['Pulso','Estas pulseras rojas… Todas llevan la misma hora. Se las pusieron antes del primer aviso.'],
      ['Central','El Celador ha arrancado la puerta. Lleva un escudo. Rodeadlo cuando lo levante.'],
      ['Navarro','Un equipo en cada sala. Cubrid el traslado de los heridos y acabad con el Celador.'],
      ['Pulso','El último paciente era un maquinista. Ha dibujado un túnel de servicio en el dorso de una radiografía.']
    ]
  },
  {
    id:'metro', name:'Andén fantasma', place:'Estación de Metro', hour:'11:38', act:1,
    objective:'Activa los dos cuadros y termina con corriente.', end:'Último tren',
    secondary:'Completa dos soldaduras', gold:'Conserva el 75 % del paso',
    story:[
      ['Central','Hay un tren detenido bajo el hospital. En los vagones oímos golpes. Dos cortos, uno largo.'],
      ['Chispa','Me sé esa señal. Hay compañeros al otro lado. Necesito corriente en los dos cuadros del andén.'],
      ['Central','Algo se mueve bajo las vías. Sellad las salidas antes de que os corten el camino de vuelta.'],
      ['Chispa','Cubrid los cuadros y reparad el generador si se apaga. En cuanto vuelva la luz, arranco.'],
      ['Chispa','En la cabina había una radio encendida. Alguien sigue contando hacia atrás desde la refinería.']
    ]
  },
  {
    id:'industria', name:'Zona industrial', place:'Refinería del este', hour:'14:12', act:1,
    objective:'Cierra las tres válvulas de combustible.', end:'Presión bajo control',
    secondary:'Salva a 10 trabajadores', gold:'Cierra las válvulas antes de la quinta oleada',
    story:[
      ['Central','El incendio avanza hacia los depósitos. Tres válvulas mantienen abierto el suministro de combustible.'],
      ['Chispa','He encontrado una cinta. Se oye la misma cuenta atrás. Es una grabación de ayer.'],
      ['Central','Alejad a los hinchados de las tuberías. Al estallar dejan una nube que quema los pulmones.'],
      ['Chispa','Llevad gente a las tres válvulas. Cuando las cerremos, podremos aislar el incendio y llegar al puerto.'],
      ['Central','Se ha cortado la cuenta atrás. Por primera vez se oye el final de la cinta. Una voz ordena hundir el ferri.']
    ]
  },
  {
    id:'puerto', name:'Puerto', place:'Port Vell', hour:'18:54', act:1, boss:'Estibador',
    objective:'Defiende ambos embarcaderos y vence al Estibador.', end:'Amarras sueltas',
    secondary:'Evacúa a 16 civiles', gold:'Conserva ambos muelles al 60 %',
    story:[
      ['Central','Han retirado la pasarela del puerto. El capitán del último ferri se niega a zarpar sin los vecinos.'],
      ['Águila','Desde la grúa veo los dos embarcaderos. Hay un gigante entre los contenedores. Le llaman el Estibador.'],
      ['Central','Una manada corre por los muelles. No dejéis que se cuele entre los dos equipos.'],
      ['Navarro','Alfa a babor. Bravo a estribor. Proteged ambos embarcaderos y acabad con el Estibador.'],
      ['Águila','El ferri está lejos de la costa. Desde aquí veo luces en los pisos del barrio. Siguen allí.']
    ]
  },
  {
    id:'barrio', name:'Ventanas encendidas', place:'Distrito residencial', hour:'21:17', act:2,
    objective:'Reúne a las tres familias de los portales iluminados.', end:'Refugio abierto',
    secondary:'Salva a 15 vecinos', gold:'Termina sin perder soldados',
    story:[
      ['Central','La lluvia borra las marcas de evacuación. Buscad tres ventanas con luz en las calles del barrio.'],
      ['Vecina','Nos dijeron que nadie volvería. Anoche vimos pasar camiones del ejército con las luces apagadas.'],
      ['Central','Los trepadores están alcanzando los balcones. Que nadie se quede solo en las azoteas.'],
      ['Navarro','Un equipo por portal. Quedaos allí hasta que salga cada familia. La reserva cubre el refugio.'],
      ['Vecina','Mi marido llevaba uno de esos camiones. Guardó la llave del arsenal en el buzón. Tomadla.']
    ]
  },
  {
    id:'base', name:'Silencio de radio', place:'Base militar', hour:'23:50', act:2,
    objective:'Recupera la grabación y llévala a la antena.', end:'Mensaje transmitido',
    secondary:'Resuelve un aviso de socorro', gold:'Conserva el 75 % del paso',
    story:[
      ['Central','La base está vacía. Todos los vehículos apuntan a la salida. El arsenal quedó abierto.'],
      ['Chispa','La grabación original sigue aquí. El coronel ordenó abandonar a los civiles. Y luego pidió que le encerrasen.'],
      ['Central','La puerta de contención está doblada hacia fuera. El coronel ya no responde por radio.'],
      ['Navarro','Primero al archivo. Después llevad la cinta a la antena. El aeropuerto tiene que oír esto.'],
      ['Central','Todas las frecuencias han recibido el mensaje. La torre ha revocado la orden de abandono. Queda un avión.']
    ]
  },
  {
    id:'aeropuerto', name:'Pista nueve', place:'Aeropuerto', hour:'03:26', act:2,
    objective:'Enciende las tres balizas de la pista en orden.', end:'Despegue confirmado',
    secondary:'Evacúa a 15 civiles', gold:'Enciende las balizas antes de la quinta oleada',
    story:[
      ['Central','El piloto no distingue la pista entre la tormenta y el humo. La reserva de combustible se agota.'],
      ['Torre','Bravo, necesito las tres balizas encendidas en orden. Os las voy a marcar en el plano.'],
      ['Central','El ruido de los motores ha atraído a una horda desde las dos terminales. Dejad una reserva en el centro.'],
      ['Navarro','Primero el umbral, luego el cruce y después la cabecera. Mantened la pista hasta que despegue.'],
      ['Torre','Ruedas arriba. El piloto dice que hay un convoy esperándoos en el puente. Y algo enorme detrás.']
    ]
  },
  {
    id:'cordon', name:'Cordón Cero', place:'Viaducto del sur', hour:'06:41', act:2, boss:'Coronel',
    objective:'Derriba al Coronel y reúne a tres soldados en la salida.', end:'Al otro lado',
    secondary:'Evacúa a 18 civiles', gold:'Termina con 10 soldados en pie',
    story:[
      ['Central','Ha pasado casi un día. Al otro lado de ese puente termina el cordón. Hoy os toca cruzar a vosotros.'],
      ['Central','El Coronel está en la calzada. Cuidado con los coches. Cuando levante los brazos, salid del círculo.'],
      ['Navarro','A todas las unidades. Abatid al Coronel y reunid a tres soldados en el convoy. Yo cierro la marcha.'],
      ['Central','Queda una frecuencia libre. Si podéis oírme al otro lado, dad cuatro golpes. Como en la plaza.'],
      ['Central','Cuatro golpes. Y otros cuatro. Y después, desde todos los refugios de la ciudad, cientos de manos respondieron.']
    ]
  }
];
export const missionFor = id => MISSIONS.find(m=>m.id===id);
export const chapter = index => String(index+1).padStart(2,'0');
export const pageArt = index => './assets/historia/' + chapter(index) + '.webp';
export const voiceTrack = (index,panel) => './assets/historia/' + chapter(index) + '-' + panel + '.mp3';
export const postcardArt = city => './assets/historia/' + city + '.webp';
export const POSTCARDS={
  cibeles:{city:'madrid',name:'Madrid · Plaza de Cibeles',x:0,z:-6,top:4.3,
    note:'Mamá, te espero donde los leones. He dejado una grulla amarilla en el borde de la fuente. Si la ves, da cuatro golpes en la puerta del autobús. — Inés'},
  puerto:{city:'barcelona',name:'Barcelona · Port Vell',x:-27,z:17,top:21,
    note:'Inés, encontré tu grulla. La doblé de nuevo en el tren y la dejé junto al último león del puerto. Si oyes cuatro golpes en el casco del ferri, soy yo. — Mamá'}
};

// Página adicional del álbum. Nunca se ofrece como mapa ni suma una medalla.
export const EXTRA={
  name:'La última postal',place:'Muelle de llegada',hour:'07:18',
  story:[
    ['Inés','Dejé una grulla de papel en Cibeles. En el puerto encontré otra. Aquel era el último ferri.'],
    ['Mamá','Inés… Abre, hija, que me voy a quedar sin nudillos.','Cuatro golpes en el cristal'],
    ['Inés','Mamá. Sabía que eras tú. Siempre das el último un poquito más fuerte.'],
    ['Inés','En el reverso de las dos postales escribimos lo mismo. «Hemos llegado».']
  ]
};
export const canReadExtra=profile=>profile.medals[MISSIONS.length-1]>0 &&
  Object.keys(POSTCARDS).every(id=>profile.secrets.includes(id));
