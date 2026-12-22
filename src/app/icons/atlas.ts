/**
 * One drawing for each subject (prototype V18, issue #149): the codes it always stands for, its name, the
 * tile of its area and the pixels, a letter for each paint. The outline is added when drawn.
 */
export interface Drawing {
  readonly codes: string;
  readonly name: string;
  readonly tile: number;
  readonly pixels: string;
}

/** The tile of each area; the first seven are the course colours of the light theme. */
export const TILES = [
  "#3271ce",
  "#8551c6",
  "#bb6226",
  "#0a8977",
  "#3c8a35",
  "#97790c",
  "#4b6b8f",
  "#ab2b69",
  "#264493",
  "#1b6b47",
] as const;

/** The paints of the Gradear mark. */
export const PAINTS: Readonly<Record<string, string>> = {
  k: "#39160c",
  h: "#904317",
  o: "#df791d",
  y: "#ffb418",
  w: "#fffdf0",
  E: "#ffedbd",
  e: "#e2b371",
  r: "#ff7160",
  s: "#c13f33",
  t: "#47cead",
  d: "#117b74",
  L: "#d6ef34",
  g: "#98b718",
  l: "#547315",
};

export const ATLAS: readonly Drawing[] = [
  {
    codes: "FGA0146",
    name: "Estruturas 1",
    tile: 0,
    pixels: `
....wwww
....wyyo
....yyyo
....oooo
.....ee
.eEEEEEEEEe
.eE......Ee
.eE......Ee
wttt....wrrr
wttd....wrrs
tttd....rrrs
dddd....ssss`,
  },
  {
    codes: "FGA0108",
    name: "Discreta 2",
    tile: 1,
    pixels: `
..www..www
.wwyywwtttd
wwyykeektttd
wyykEEEEkttd
yyykeEEekttd
yyykEEEEkttd
oyyykeekttdd
.oyyykkttdd
..ooo..ddd`,
  },
  {
    codes: "FGA0157",
    name: "Estatística",
    tile: 2,
    pixels: `
.........wwy
.........wyo
.........yyo
.....www.yyo
.....wtt.yyo
.....ttd.yyo
.www.ttd.yyo
.wrs.ttd.yyo
.rrs.ttd.yyo
.rrs.ttd.ooo
EEEEEEEEEEEE
eeeeeeeeeeee`,
  },
  {
    codes: "FGA0313",
    name: "Requisitos",
    tile: 3,
    pixels: `
....wwyy
.oooyyyyooh
owwwwwwwweeh
owwwdEEEEeeh
owddEEhhhEeh
oEEEEEEEEeeh
oEEddEEEEeeh
oEdtEEhhhEeh
oEEEEEEEEeeh
oEEddEEeeeEh
oEdtEEhhhEeh
.eeeeeeeeeh`,
  },
  {
    codes: "FGA0073",
    name: "Digital · teoria",
    tile: 4,
    pixels: `
...y.y.y.y
...o.o.o.o
..wEEEEEEe
yoEttttttdey
..Etkwwwkd
yoEtkwyykdey
..Etkyookd
yoEtkkkkkdey
..Ettttttd
..edddddde
...y.y.y.y
...o.o.o.o`,
  },
  {
    codes: "FGA0071",
    name: "Digital · prática",
    tile: 5,
    pixels: `
.....ww
.y...yy...y
..E......E
....wwwr
...wwrrrs
yE.wErrrs.Ey
...wrrrss
...rrrsss
..rrrrrrss
..ssssssss
....E..E
....e..e`,
  },
  {
    codes: "FCTE0005 FGA0085",
    name: "Grafos",
    tile: 1,
    pixels: `
.....www
.....wyo
.....yoo
....e..e
...e....e
..e......e
.wrr.....wtt
.rrsEEEEEttd
.rss.....tdd
...e....e
....e..e
.....wEE
.....Eee`,
  },
  {
    codes: "FGA0066 FGA0160 MAT0025 MAT0026 MAT0027 MAT0031",
    name: "Cálculo",
    tile: 1,
    pixels: `
........www
.......wwEEe
.......Eee.e
......EEe
......EEe
...wwEEEEee
.....EEe
.....EEe
....EEe
.ww.EEe
.wEEEe
..eee`,
  },
  {
    codes: "FGA0380",
    name: "Processos",
    tile: 2,
    pixels: `
..wwwwwwww
.wwEEEEEEEe
wwkkEEEEkkEe
wEkkEEEEkkEe
wEEEEEEEEEEe
wEEEEkkEEEEe
wEEEEkkEEEEe
wEEEEEEEEEEe
wEkkEEEEkkEe
wEkkEEEEkkEe
.eEEEEEEEEe
..eeeeeeee`,
  },
  {
    codes: "FGA0003 FGA0124 FGA0158 FGA0210 FGA0242 CIC0004",
    name: "Programação",
    tile: 0,
    pixels: `
.wwwwwwwwwww
wrryyttEEEeee
Ekkkkkkkkkkke
Ekwwkkkkkkkke
Ekkwwkkkkkkke
Ekkkwwkkkkkke
Ekkwwkkkkkkke
Ekwwkttttkkke
Ekkkkkkkkkkke
.eeeeeeeeeee`,
  },
  {
    codes: "FGA0030",
    name: "Estruturas 2",
    tile: 0,
    pixels: `
....wwww
..wwEEEEee
wwEEEEEEEEee
eeEEEEEEEEoo
..eeEEEEoo
wy..eeee..oy
oyyy....yyoo
..ooyyyyoo
wt..oooo..td
dttt....ttdd
..ddttttdd
....dddd`,
  },
  {
    codes: "FGA0060 FGA0137",
    name: "Banco de dados",
    tile: 0,
    pixels: `
..wwwwww
.wEEEEEEe
wEEEEEEEEe
wteeeeeeed
.tttttttd
wkkddddkke
wEEEEEEEEe
wyeeeeeeeo
.yyyyyyyo
wkkooookke
wEEEEEEEEe
.rreeeees
..rrrrss`,
  },
  {
    codes: "FGA0142 FGA0170 FGA0309",
    name: "Sistemas",
    tile: 0,
    pixels: `
.wwwwwwwwww
wEEEEEEEEEEe
wEkkkkkkkkEe
wEkdtttttdEe
wEkdtttwtdEe
wEkddttttdEe
wEkkkkkkkkEe
wEEEEEEEryEe
.eeeeeeeeee
....EEee
..wwEEEEee`,
  },
  {
    codes: "FGA0211 FGA0244",
    name: "Redes",
    tile: 0,
    pixels: `
....wwwww
....wttte
....wddde
....eeeee
......e
..EEEEEEEEE
..e.......e
wwwww...wwwww
wyyye...wrrre
woooe...wssse
eeeee...eeeee`,
  },
  {
    codes: "FGA0221 FGA0299",
    name: "Inteligência",
    tile: 0,
    pixels: `
.....yr
.....ro
.....ee
..wwwwwwww
.wEEEEEEEEe
.wkkkkkkkEe
ywktkkktkEeo
owktkkktkEeh
.wkkkkkkkEe
.wEEEEEeEEe
..eeeeeeee
...tddttd`,
  },
  {
    codes: "FGA0134 FGA0208 FGA0312 FGA0316 FGA0317",
    name: "Desenvolvimento",
    tile: 3,
    pixels: `
..www....www
.wEEe....wre
.wEee....rse
..e.......e
..e.......e
..e.....eEe
..e...eEe
..eeeee
..ee
.wttt
.wttd
..dd`,
  },
  {
    codes: "FGA0274 FGA0314 FGA0315",
    name: "Testes",
    tile: 3,
    pixels: `
.wwwwwwww
wEEEEEEEEe
wErrEEEEee
wEssEEEEee
wEEEEEEEEe
wEeEeeeEEe..w
wEEEEEEEEe.wt
wEeEeeEEE.tt
wEEEEEwt.ttd
wEEEee.wttd
wEEEEee.td
.eeeeeee`,
  },
  {
    codes: "FGA0152 FGA0173",
    name: "Interação",
    tile: 7,
    pixels: `
.w
.ww
.wEw
.wEEw
.wEEEw
.wEEEEw
.wEEEEEw
.wEEEEEEw
.wEEEeeee
.wEeeE
.we.yyo
....oyyo
.....oo`,
  },
  {
    codes: "FGA0090 FGA0107 FGA0117 IFD0171 IFD0173",
    name: "Física",
    tile: 6,
    pixels: `
.ww......ww
ww.e....ew.e
w...e..e...e
w....ee....e
.e..wyyy..e
..eewyyoee
..eeoyooee
.e..oooo..e
e....ee....w
e...e..e...w
.e.e....e.w
..e......e`,
  },
  {
    codes: "FGA0047 FGA0104 FGA0177 IQD0125 IQD0126",
    name: "Química",
    tile: 6,
    pixels: `
...wwwwww
....wEEe
....w.Ee..w
....w.Ee
....w.te
...w...Ee
..w..t..Ee
..wtttttEe
.wtwtttttEe
.wttttwttde
wtttttttddde
wdddddddddde
.eeeeeeeeee`,
  },
  {
    codes: "FGA0057 FGA0067 FGA0068 FGA0074 FGA0099 FGA0101 FGA0261",
    name: "Circuitos",
    tile: 4,
    pixels: `
...y.....y
.wEEEEEEEEEe
.wttttttttde
.wtyyyttytde
.wtttyttyyde
.wytyyytytde
.wytwwwtytde
.wytwkEtttde
.wytEEEyytde
.wyyyttyttde
.wddddddddde
.eeeeeeeeeee
...y.....y`,
  },
  {
    codes: "FGA0017 FGA0109 FGA0201 FGA0308 FGA0311 FGA0280",
    name: "Integrados",
    tile: 4,
    pixels: `
..y.y.y.y.y
..e.e.e.e.e
.wwwEEEEEEEe
wddddddddddde
wdwwdddddddke
wdddddyydddke
wdkkkkooookke
.eeeeeeeeeee
..y.y.y.y.y
..o.o.o.o.o`,
  },
  {
    codes: "FGA0069 FGA0070 FGA0072 FGA0087 FGA0098 FGA0100 FGA0132",
    name: "Medição",
    tile: 5,
    pixels: `
..wwwwwww
.wyyyyyyyo
.wdEEEEedo
.wdkrErkdo
.wdEEEEedo
.wyyyyyyyo
.wykkkkyyo
.wykkeekyo
.wykkkkeyo
.wyyyyyyyo
.wyrrykkyo
..ooooooo
...s...k`,
  },
  {
    codes: "FGA0086 FGA0119 FGA0120",
    name: "Magnetismo",
    tile: 6,
    pixels: `
wEEe....wEEe
wEEe....wEEe
eeee....eeee
wrrs....wrrs
wrrs....wrrs
wrrs....wrrs
wrrs....wrrs
wrrrs..wrrrs
.rrrrssrrrs
..rrrrrrrs
...ssssss`,
  },
  {
    codes: "FGA0092 FGA0102 FGA0219",
    name: "Sinais",
    tile: 6,
    pixels: `
...ww
..wEEe
..wEEe
.wEeeE
.wE..E.....w
wEe..EE...wE
Ee....E..wEe
......E..wE
......EewEe
.......EEe
.......ee`,
  },
  {
    codes: "FGA0093 FGA0188",
    name: "Controle",
    tile: 5,
    pixels: `
....wwwww
..wwEEEEEEe
.wEEkkkrrEEe
.wEkEEEkrEEe
wEkEEEEEkrEEe
wEkEEEErEkEEe
wEEEEErsEEEEe
wEEEekkeEEEEe
.wEEekkeEEEe
..weeeeeeee
...hhhhhhh`,
  },
  {
    codes: "FGA0168",
    name: "Desenho técnico",
    tile: 7,
    pixels: `
.w
.ww
.woy
.wyoy
.wyyoy
.wy.yoy
.wy..yoy
.wy...yoy
.wy....yoy
.wyyyyyyyoy
.wyoyoyoyoyo
.oooooooooooo`,
  },
  {
    codes: "FGA0075 FGA0077 FGA0078 FGA0191 FGA0283 FGA0285",
    name: "Materiais",
    tile: 6,
    pixels: `
.....www
...wwEEEee
.wwEEEEeeeee
wEEEEeeeeeeeo
eeEEeeeeeoooo
tteeeeeoooyyo
tttteoooyyyyo
ttttddyyyyyyo
ttttddyyyyyyo
dtttddyyyyyoo
..ddddyyooo
....ddooo`,
  },
  {
    codes: "FGA0023 FGA0091 FGA0163 FGA0284 FCTE0017 FCTE0018",
    name: "Mecânica",
    tile: 6,
    pixels: `
.....wwy
.wy..wyy..wy
.wyyyyyyyooy
..wyyyyyyyo
..yyykkkyyo
wwyykEEekyyyo
wyyykEtekyyyo
oyyykeedkyyoo
..oyykkkyyo
..oyyyyyyoo
.yyooyyyooyo
.oo..yyo..oo
.....ooo`,
  },
  {
    codes: "FGA0154 FGA0179 FGA0229",
    name: "Estruturas",
    tile: 6,
    pixels: `
wwwwwwwwwwww
wEEEEEEEEEEe
.eeeeeeeeee
....wEEe
....wEEe
....wEEe
....wEEe
....wEEe
.wwwwwwwwww
wEEEEEEEEEEe
eeeeeeeeeeee`,
  },
  {
    codes: "FCTE0014 FGA0204 FGA0252 ENM0080",
    name: "Fluidos",
    tile: 0,
    pixels: `
......w
.....wwt
....wwttd
....wtttd
...wtttttd
..wwtttttdd
..wttttttdd
.wtwttttttdd
.wtwttttttdd
.ttwwtttttdd
..tttttttdd
...ddddddd`,
  },
  {
    codes: "FGA0024 FGA0088 FGA0089 FGA0169 FGA0262 ENM0068 ENM0071",
    name: "Energia",
    tile: 5,
    pixels: `
......wwwy
.....wwwy
....wwyy
...wwyy
..wwyyy
.wwyyyyyyyyo
.wyyyyyyyyo
.oooooyyyo
.....yyyo
....yyyo
...yyo
...yo
...o`,
  },
  {
    codes: "FGA0025",
    name: "Solar e eólica",
    tile: 5,
    pixels: `
......w
..w...y...w
...y.....y
.....www
....wyyyo
...wyyyyyo
wy.wyyyyyo.yw
...wyyyyyo
....oyyyo
.....ooo
...y.....y
..w...y...w
......w`,
  },
  {
    codes: "FGA0156 FGA0175",
    name: "Combustíveis",
    tile: 5,
    pixels: `
.wwwwww..w
.wyyyyyo..e
.wEEEEeo..ee
.wEttteo..ke
.wEEEEeo...e
.wyyyyyoee.e
.wyyyyyo.e.e
.wyrrryo.e.e
.wyssryo.eee
.wyyyyyo
.ooooooo
wwEEEEeee`,
  },
  {
    codes: "FGA0141 FGA0302",
    name: "Ambiente",
    tile: 9,
    pixels: `
.........www
......wwwLLl
....wwLLLLLl
...wLLLLLLgl
..wLLLLLLggl
..wLLLLLgggl
.wLLLLLggggl
.wLLLgggggl
.wLLgggggl
..ggggggl
..gglll
.og
o`,
  },
  {
    codes:
      "FGA0076 FGA0155 FGA0190 FGA0214 FGA0226 FGA0228 FGA0230 FGA0266 FGA0267",
    name: "Automotiva",
    tile: 2,
    pixels: `
...wwwwwww
..wrkEEEEks
..rkEttttks
.rkEtttttdks
wrrrrrrrrrrrs
wrrrrrrrrrrrs
wyyrrkkkrryys
roorrrrrrroos
sEEEEEEEEEEEs
.kkk.....kkk
.eek.....eek`,
  },
  {
    codes: "FGA0194",
    name: "Motores",
    tile: 2,
    pixels: `
..wwwwwww
.wEEEEEEEe
.wkkkkkkke
.wEEEEEEEe
.wEEkkEEEe
..eeEEeee
....Ee
....Ee
.....Ee
.....EEe
....wEEEe
....EekeE
.....eee`,
  },
  {
    codes: "FGA0008 FGA0037 FGA0048 FGA0105 FGA0106 FGA0121 FGA0254 FGA0281",
    name: "Voo espacial",
    tile: 8,
    pixels: `
.....wr
....wrrs
...wrrrrs
...wEEEEe
...wEkkEe
...wkttke
...wEddEe
..rEEEEEEr
..rEEyyEEs
.rrEEooEEss
.rs.eeee.ss
....oyyo
.....yo
.....o`,
  },
  {
    codes: "FCTE0009 FGA0038 FGA0039 FGA0043 FGA0045 FGA0050",
    name: "Aeronaves",
    tile: 8,
    pixels: `
.....ww
.....wE
.....wE
....wEEe
...wEEEEe
..wEEEtEEe
.wEEEEtEEEe
wEEEeEteEEEe
ree..Ete..es
.....Ete
....wEEe
...wrrrrs`,
  },
  {
    codes: "FGA0062 FGA0300",
    name: "Satélites",
    tile: 8,
    pixels: `
.........wwy
........wtdo
.......wtdo
....ww.wdo
...wyyw.o
...wyEEE
..e.EEee
.wy..ee..e
wtdo....eEe
tdo......ee
do.........e`,
  },
  {
    codes: "FGA0118",
    name: "Geografia",
    tile: 9,
    pixels: `
...wwwwww
..wtttLLgl
.wtttLLLLgl
wLLttLLgtttd
wLLLttggtttd
wLLLtttttgtd
wtLLLtttLLgd
.ttLggttLLd
.tttggtttdd
..dtgttddd
....dddd`,
  },
  {
    codes: "FGA0164",
    name: "Humanidades",
    tile: 7,
    pixels: `
.wwww...wwww
wEEEEw.wEEEEe
wEEEEEEEtttEe
wEhhhEeEEEEee
wEEEEEeEhhhEe
wEhhhEeEEEEee
wEEEEEeEhhhEe
wEhhhEeEEEEee
wEEEEEeEEeeee
reeeeEeEeeeos
.rrrreeessss`,
  },
  {
    codes: "FGA0133 FGA0265",
    name: "Economia",
    tile: 2,
    pixels: `
.....wwwww
....wyyyyyo
....oyyyyyo
....hoooooh
....wyyyyyo
.wwwwwooooh
wyyyyyooyyo
oyyyyyooooh
hooooohyyyo
wyyyyyooooh
oyyyyyoyyyo
.hhhhhoooo`,
  },
  {
    codes: "FGA0148",
    name: "Segurança",
    tile: 5,
    pixels: `
....wwwww
...wyoyyyo
..wyyooyyyo
.wyyoooyyyyo
.wyyooyyyyyo
.wyyooyyyyyo
.wyyyyyyyyyo
wwwwyyyyyyyyy
ooooooooooooo`,
  },
  {
    codes: "FGA0303 FGA0304 FGA0307",
    name: "Projetos",
    tile: 3,
    pixels: `
....wwww
...wo..yo
.wwwwwwwwww
wrrrrrrrrrrs
wrrrrrrrrrrs
weeeeyyeeees
wkkkkookkkks
wrrrrrrrrrrs
wrrrrrrrrrrs
.ssssssssss`,
  },
  // The areas of the other units, chosen by `subjects.ts`.
  {
    codes: "",
    name: "Saúde",
    tile: 7,
    pixels: `
..ww...rr
.wrrr.rrrr
wrrrrrrrrrs
rrrrwwrrrrs
rrrrwwrrrrs
rrwwwwwwrrs
rrwwwwwwrss
.rrrwwrrrs
..rrwwrrs
...rrrrs
....rrs
.....s`,
  },
  {
    codes: "",
    name: "Enfermagem",
    tile: 3,
    pixels: `
.........ww
..........ww
........wwE
.......yw.w
......wEEw
.....wtEe
....wttEe
...wttde
..wEtde
...Eee
..e
.e
e`,
  },
  {
    codes: "",
    name: "Farmácia",
    tile: 3,
    pixels: `
......rrrr
.....rwrrrr
....rwrrrrs
...rwrrrrrs
..wErrrrrs
.wEEErrrs
wEwEEErs
wwEEEEe
wEEEEe
EEEEe
.eee`,
  },
  {
    codes: "",
    name: "Odontologia",
    tile: 0,
    pixels: `
.www...www
wwwEEwEEEEe
wwEEEEEEEEe
wwEEEEEEEEe
wEEEEEEEEEe
.EEEEEEEEe
.EEEEEEEEe
.EEEeeEEEe
.EEe..eEEe
.EEe..eEEe
..Ee...Ee
..e....e`,
  },
  {
    codes: "",
    name: "Nutrição",
    tile: 4,
    pixels: `
......LL
.....lLl
.....l
.rrr.lrrr
rwrrrrrrrs
rwrrrrrrrrs
rrrrrrrrrrs
rrrrrrrrrrs
rrrrrrrrrss
.rrrrrrrrs
.rrrrrrrss
..rss.sss`,
  },
  {
    codes: "",
    name: "Movimento",
    tile: 5,
    pixels: `
.......ww
.......wEww
.......wEEEe
......wEEEe
.....wEEee
....wEEe
...wEEe
.wwEEe
wEEEe
wEEEEe
.eeEEe
...ee`,
  },
  {
    codes: "",
    name: "Fala",
    tile: 2,
    pixels: `
.wwwwwwwww
wEEEEEEEEEe
wEEEErEEEEe
wErEErErEEe
wErErrErErk
wErErrErEre
wErEErErEEe
wEEEErEEEEe
.EEEEEEEEe
..eEEeeee
..EEe
..Ee
..e`,
  },
  {
    codes: "",
    name: "Esporte",
    tile: 4,
    pixels: `
....www
..wwEkEEe
.wEEkkkEEe
.wEEEkEEEe
wEEEEEEEEEe
wkEEEEEEEke
wkkEEkEEkke
wEEEkkkEEee
.EEEkkkEEe
.eEEEEEEee
..eekkeee
....eee`,
  },
  {
    codes: "",
    name: "Psicologia",
    tile: 1,
    pixels: `
...rrr.rrr
..rwrrkrrrs
.rwrrskrrrrs
.rrsrrkrsrrs
rwrrrskrrrsrs
rrrsrrkrrrrrs
rrsrrrkrsrrrs
rrrrrskrrsrrs
.rrsrrkrrrrs
.rrrrskrsrs
..ssrrkrrs
....sskss`,
  },
  {
    codes: "",
    name: "Genética",
    tile: 8,
    pixels: `
.tt......rr
.ttd....rrs
..ttEEEErs
...ttdrrs
....trrs
....rrtd
...rrsttd
..rrEEEttd
..rrs..ttd
..rrEEEttd
...rrsttd
....rrtd`,
  },
  {
    codes: "",
    name: "Biologia",
    tile: 9,
    pixels: `
....wwd
...wttd
...wtte
....wttd
.....wtte
.....EwtEe
......ee.Ee
..........Ee
.ttttt....Ee
..eee....Ee
...E...EEe
.wEEEEEEEe
wEEEEEEEEEe`,
  },
  {
    codes: "",
    name: "Zoologia",
    tile: 1,
    pixels: `
.k.......k
..k.....k
oo.k...k.oo
oyyo.k.oyyo
oywyokoywyo
oyyyokoyyyo
.oyyokoyyo
..oookooo
.rrsokorrs
rwrsk.krwrs
rrss...rrss
.ss.....ss`,
  },
  {
    codes: "",
    name: "Floresta",
    tile: 9,
    pixels: `
....LLL
..LLLLgg
.LLwLLLgg
.LwLLLLggg
LLLLLgLLggl
LLLLLLLgggl
LgLLLLggggl
.gggLggggl
..lllogll
....hoo
....hoo
...hhooo`,
  },
  {
    codes: "",
    name: "Campo",
    tile: 5,
    pixels: `
.....yy
.....yo
..yy.yo.yy
..yyoyoyyo
...yoyoyo
.yy.oyo.yy
.yyooyooyyo
..yyoyoyyo
....oyo
.L...o..LL
.LLg.o.LLg
..Lgg.Lgg
....glg`,
  },
  {
    codes: "",
    name: "Geologia",
    tile: 8,
    pixels: `
...wwwwww
..wttwtttd
.wttwttwttd
wtttttttwttd
ttttttttttdd
.ddtttttddd
..tdttttdd
...tdttdd
....tdtd
.....tdd
......d`,
  },
  {
    codes: "",
    name: "Direito",
    tile: 6,
    pixels: `
.....yy
.....yo
.yyyyyyyyyo
.y...yo...y
y.y..yo..y.y
y.y..yo..y.y
wEEe.yo.wEEe
.ee..yo..ee
.....yo
.....yo
...yyyyoo
..oooooooo`,
  },
  {
    codes: "",
    name: "Administração",
    tile: 2,
    pixels: `
....hhhh
...ho..ho
.oooooooooo
oyyyyyyyyyyo
oyyyyyyyyyyo
ooyyywwyyyoo
hoooowEooooh
oyyyyeeyyyyo
oyyyyyyyyyyo
oyyyyyyyyyyo
.hhhhhhhhhh`,
  },
  {
    codes: "",
    name: "Contabilidade",
    tile: 4,
    pixels: `
.wwwwwwwww
wEEEEEEEEEe
wEtttttttEe
wEttttkktEe
wEEEEEEEEEe
wEkEkEkErEe
wEEEEEEEEEe
wEkEkEkErEe
wEEEEEEEEEe
wEkEkkkErEe
wEEEEEEEEEe
.eeeeeeeee`,
  },
  {
    codes: "",
    name: "Arquitetura",
    tile: 0,
    pixels: `
.....rr
....rrrs.hh
...rrrrrshh
..rrrrrrrsh
.rrrrrrrrrs
rrrrrrrrrrrs
.wEEEEEEEEe
.wEtdEhhEEe
.wEtdEhoEEe
.wEEEEhhEEe
.wEEEEhhEEe`,
  },
  {
    codes: "",
    name: "Línguas",
    tile: 1,
    pixels: `
.wwwwwww
wEEErEEEe
wEErErEEe
wEErrrEEe
wEErErEEe.t
.eEEeeeettt
.EE.ttttttttd
.e..tttwttttd
....twwwwwttd
....ttwtwtttd
....tttwttttd
.....ddddttd
.........td`,
  },
  {
    codes: "",
    name: "Linguística",
    tile: 3,
    pixels: `
.........ww
.......wwEe
......wEEe
.....wEkEe
....wEkEe
...wEkEe
...EkEe
..wkee
..k
.y
.kkkk.kkk.k`,
  },
  {
    codes: "",
    name: "Arquivo",
    tile: 2,
    pixels: `
.oooooooooo
oyyyyyyyyyyo
oyyywwwwyyyo
oyyyykkyyyyo
oyyyyyyyyyyo
.hhhhhhhhhh
oyyyyyyyyyyo
oyyywwwwyyyo
oyyyykkyyyyo
oyyyyyyyyyyo
.hhhhhhhhhh
.hh......hh`,
  },
  {
    codes: "",
    name: "Artes",
    tile: 7,
    pixels: `
...wwwwww
..wEEEEEEEe
.wErrEEttEEe
wEErrEEttEEe
wEEEEEEEEEEe
wEyyEEEEEEe
wEyyEEEeee
wEEEEEEe
.wEEggEe
.wEEggEEe
..eEEEEEe
....eeee`,
  },
  {
    codes: "",
    name: "Teatro",
    tile: 7,
    pixels: `
wwwwwwwwwww
wEEEEEEEEEe
wEkkEEEkkEe
wkEEkEkEEke
wEEEEEEEEEe
wrrEEEEErre
wEkEEEEEkEe
.EEkkkkkEe
.EEErrrEEe
..EEEEEEe
...eEEee
.....e`,
  },
  {
    codes: "",
    name: "Cinema",
    tile: 7,
    pixels: `
.kk.ww.kk.ww
wkk.wwkkwwk
wwwwwwwwwwww
wkkwwkkwwkke
wwwwwwwwwwwe
EEEEEEEEEEEe
EEEEErEEEEEe
EEEEErrEEEEe
EEEEErrrEEEe
EEEEErrEEEEe
EEEEErEEEEEe
eeeeeeeeeeee`,
  },
  {
    codes: "",
    name: "Jornalismo",
    tile: 6,
    pixels: `
wwwwwwwwww
wkkkkkkkkEe
wkkkkkkkkEee
wEEEEEEEEEee
wttttEhhhEee
wttttEEEEEee
wttddEhhhEee
wEEEEEEEEEee
wEhhhhhhhEee
wEEEEEEEEEee
wEhhhhhEEEee
.eeeeeeeeee`,
  },
  {
    codes: "",
    name: "Comunicação",
    tile: 2,
    pixels: `
.........ww
.......wwrr
.....wwrrrs.y
wwwwwrrrrrs
wErrrrrrrrs.y
wErrrrrrrrs.y
eErrrrrrrrs
eeesssrrrrs.y
.EEe..ssrrs
.EEe....sss
..EEe
..eee`,
  },
  {
    codes: "",
    name: "Música",
    tile: 1,
    pixels: `
....wwwwwww
....yyyyyyyo
....yyyyyyyo
....yo...yo
....yo...yo
....yo...yo
....yo...yo
..wyyo.wyyo
.wyyyowyyyo
.yyyyoyyyyo
.oyyo.oyyo
..oo...oo`,
  },
  {
    codes: "",
    name: "História",
    tile: 2,
    pixels: `
oyyyyyyyyyo
.hhhhhhhhh
.wEEEEEEEe
.wEyyyyyEe
..wEyyyEe
...wEyEe
...wEyEe
..wEEyEEe
.wEEEyEEEe
.wEyyyyyEe
.hhhhhhhhh
oyyyyyyyyyo`,
  },
  {
    codes: "",
    name: "Filosofia",
    tile: 1,
    pixels: `
...yyyyy
..ywwyyyo
.ywyyyyyyo
.ywyyyyyyo
.yyyyyyyyo
.yyoyyyoyo
..yyoyoyo
...yyoyo
....oyo
...wEEEe
...eeeee
...wEEEe
....eee`,
  },
  {
    codes: "",
    name: "Sociedade",
    tile: 3,
    pixels: `
.....ww
....wEEe
.ww.EEEe.ww
wEEe.ee.wEEe
EEEe....EEEe
.ee.rrrr.ee
...rrrrrs
.ttrrrrrsyy
tttdrrrrsyyyo
tttdrrrrsyyyo
tttdrrrrsyyyo
.ddd.sss.ooo`,
  },
  {
    codes: "",
    name: "Antropologia",
    tile: 2,
    pixels: `
...ooooo
...hhhhh
....ooo
...ooooh
..oyyoooh
.owwwwwwwh
.orkrkrkrh
ooookoooohh
owwwwwwwwwh
.ookookooh
..oooooh
...hhhhh`,
  },
  {
    codes: "",
    name: "Relações internacionais",
    tile: 8,
    pixels: `
.E
.errr....rr
.erwrrrrrrs
.errrrwwrrs
.erryywwyrs
.errrrwwrrs
.erwrrrrrrs
.esss.rrsss
.e.....ss
.e
.e
.e
EEe`,
  },
  {
    codes: "",
    name: "Política",
    tile: 6,
    pixels: `
...wwwwww
...wEEEEe
...wEtEEe
...wEEtEe
...wtEEte
...wEttEe
.wwwEEEEwww
wEEkkkkkkEEe
wEEEEEEEEEEe
wEEEttttEEEe
wEEEttttEEEe
wEEEEEEEEEEe
.eeeeeeeeee`,
  },
  {
    codes: "",
    name: "Educação",
    tile: 5,
    pixels: `
.........rr
........rrrs
.......Errrs
......yyErs
.....ywyyE
....ywyyo
...ywyyo
..ywyyo
.Eyyyo
.EEyo
kEEo
kke`,
  },
];
