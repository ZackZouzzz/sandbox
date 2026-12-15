"use strict";
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const commandRanks = [1e3, 1500, 2e3, 2500, 3e3, 3400, 3800, 4200, 4600, 5e3];
const townRanks = [4e3, 7e3, 12e3, 18e3, 27e3, 35e3, 45e3, 6e4, 75e3, 1e5];
const batches = [500, 800, 1200, 1500, 2e3, 2500, 3e3, 4e3, 5e3, 6e3];
const speeds = [300, 400, 500, 600, 750, 900, 1100, 1300, 1500, 1800];
const rows = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5];
const rates = { spear: [1e3, 300, 0, 10], bow: [1e3, 600, 0, 11], horse: [1800, 400, 0, 15], engineer: [1200, 800, 400, 13] };
const ordinary = [800, 1500, 2500, 4e3, 5500, 7e3, 8500, 1e4, 12e3, 15e3];
const elite = [1500, 2500, 4e3, 5500, 7500, 9e3, 11e3, 13e3, 16e3, 2e4];
const advice$1 = [1500, 2500, 4e3, 5500, 7500, 9e3, 10500, 12e3, 14e3, 15e3];
const scaled = (cost) => Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, ["food", "wood", "stone"].includes(k) ? v * 10 : v]));
function musterTargets(targets2, divide2) {
  const fixed = { bandits: 800, rival: 2e3, jiange: 3e3, xiangyang: 3500, hefei: 4e3, "shu-bandits": 800, "shu-pass": 2500 };
  for (const [id, t] of Object.entries(targets2)) {
    const troops2 = fixed[id] || (t.level ? (t.elite ? elite : ordinary)[t.level - 1] : t.troops * 100);
    const site = { ...t, troops: troops2, loot: scaled(t.loot || {}), suggested: t.level ? advice$1[t.level - 1] : Math.ceil(troops2 * 1.25) };
    if (t.defenders) site.defenders = divide2(t.defenders, troops2);
    if (t.yield) site.yield = t.yield * 10;
    targets2[id] = site;
  }
}
function trainSpec(level, unit, bonus, n) {
  const i = level - 1, limit = batches[i], speed = Math.floor(speeds[i] * (100 + bonus) / 100);
  const amount = n != null ? n : limit, [food, wood, stone, weight] = rates[unit];
  const price = (v) => Math.ceil(v * amount / 1e3);
  return {
    amount,
    limit,
    speed,
    slots: rows[i],
    type: "troops",
    cost: { food: price(food), wood: price(wood), ...stone ? { stone: price(stone) } : {} },
    seconds: Math.ceil(amount * 6 * weight / speed)
  };
}
function convertSave(s) {
  var _a, _b;
  if (s.armyVersion === 2 || s.mission || ((_a = s.hunt) == null ? void 0 : _a.active)) return false;
  s.armyVersion = 2;
  s.wallet = scaled(s.wallet);
  s.wallet.troops *= 100;
  s.recruited *= 100;
  for (const k of Object.keys(s.units)) s.units[k] *= 100;
  for (const [id, j] of Object.entries(s.jobs)) {
    if (id === "camp") {
      j.amount *= 100;
      continue;
    }
    j.amount *= 10;
    j.bank = (j.bank || 0) * 10;
  }
  if ((_b = s.reports[0]) == null ? void 0 : _b.army) s.lastArmy = Object.fromEntries(Object.entries(s.reports[0].army).map(([k, v]) => [k, v * 100]));
  if (s.preparation) for (const k of Object.keys(s.preparation.army)) s.preparation.army[k] *= 100;
  s.ward = { light: [], heavy: { spear: 0, bow: 0, horse: 0, engineer: 0 } };
  s.reserves = [];
  return true;
}
function assigned(team, n) {
  let rest = n, weight = team.reduce((a, h) => a + commandRanks[h.level - 1], 0);
  return team.map((h) => {
    const cap = commandRanks[h.level - 1], size = Math.min(cap, Math.round(rest * cap / weight));
    rest -= size;
    weight -= cap;
    return { name: h.name, cap, size };
  });
}
function casualties(s, m, kind, now) {
  if (s.armyVersion !== 2 || !m.army || !m.playerUnits) return;
  const [quick, slow] = { newbie: [80, 20], ordinary: [60, 30], elite: [50, 30], pk: [40, 35], siege: [30, 40] }[kind];
  const result = { light: 0, heavy: 0, dead: 0, byType: {} }, army = {};
  for (const k of Object.keys(s.units)) {
    const loss2 = m.army[k] - m.playerUnits[k];
    const light = Math.floor(loss2 * quick / 100), heavy = Math.round(loss2 * (quick + slow) / 100) - light, dead = loss2 - light - heavy;
    result.byType[k] = { light, heavy, dead };
    result.light += light;
    result.heavy += heavy;
    result.dead += dead;
    s.ward.heavy[k] += heavy;
    army[k] = light;
  }
  if (result.light) s.ward.light.push({ army, end: now + 6e4 });
  m.casualties = result;
}
function recover(s, now) {
  if (!s.ward) return false;
  const ready = s.ward.light.filter((job) => job.end <= now);
  if (!ready.length) return false;
  for (const job of ready) for (const [id, n] of Object.entries(job.army)) {
    s.units[id] += n;
    s.wallet.troops += n;
  }
  s.ward.light = s.ward.light.filter((job) => job.end > now);
  return true;
}
function marchFood(n, site) {
  return Math.ceil(n * (site.march || 5e3) / 2e5);
}
const officers = /* @__PURE__ */ JSON.parse('[{"name":"诸葛亮","faction":"蜀","grade":"名将","asset":"zhuge-liang","station":"farm","bonus":50,"weapon":"羽扇","style":"卧龙","color":"jade","skills":[{"name":"奇门布阵","description":"偶数回合重整军阵，本回合全军攻击提高 18%。","unlock":1,"amount":18,"targets":["attack"],"when":["even"]},{"name":"八门分阵","description":"回合开始时，我方若仍有至少三种兵，全军本回合受到的伤亡减少 10%。","unlock":3,"amount":10,"targets":["guard"],"when":["mixed3"]},{"name":"八阵应变","description":"三种兵在阵且被克阵时，全军减伤提高 16%，并消除当回合敌军的克阵优势。 每战一次。","unlock":5,"amount":16,"targets":["guard"],"when":["mixed3","countered"],"lore":"诸葛亮推演兵法，作八阵图。","source":"三国志·诸葛亮传","ultimate":"zhuge-liang","rule":"cancelEdge"}],"role":"三军解阵","roleHint":"混编至少三种兵，遇到克制己方的阵型时反制。"},{"name":"关羽","faction":"蜀","grade":"名将","asset":"guan-yu","station":"camp","bonus":50,"weapon":"偃月刀","style":"云长","color":"jade","skills":[{"name":"横扫千军","description":"奇数回合挥刀开路，本回合长矛兵攻击提高 32%；须有长矛兵在阵。","unlock":1,"amount":32,"targets":["spear"],"when":["odd"]},{"name":"并辔突进","description":"前两回合，若长矛兵与骑兵均在阵，本回合骑兵攻击提高 16%。","unlock":3,"amount":16,"targets":["horse"],"when":["opening","spear"]},{"name":"白马斩将","description":"有长矛兵且克制敌阵时，全军攻击提高 20%，敌军当回合无法暴击。 每战一次。","unlock":5,"amount":20,"targets":["attack"],"when":["edge","spear"],"lore":"白马之战，关羽望见颜良麾盖，策马入阵斩将，解了白马之围。","source":"三国志·关羽传","ultimate":"guan-yu","rule":"denyCrit"}],"role":"克阵斩将","roleHint":"先看敌方阵型，带长矛兵克阵，封住敌方暴击。"},{"name":"张辽","faction":"魏","grade":"精英","asset":"zhang-liao","station":"camp","bonus":30,"weapon":"贯阵枪","style":"文远","color":"blue","skills":[{"name":"铁骑突阵","description":"奇数回合率骑兵冲阵，本回合骑兵攻击提高 36%；须有骑兵在阵。","unlock":1,"amount":36,"targets":["horse"],"when":["odd"]},{"name":"侧翼驰射","description":"偶数回合若我方骑兵、弓兵均在阵，本回合弓兵攻击提高 22%。","unlock":3,"amount":22,"targets":["bow"],"when":["even","horse"]},{"name":"八百破晓","description":"前两回合若敌军人数不少于我军，本回合全军攻击提高 26%。 每战一次。","unlock":5,"amount":26,"targets":["attack"],"when":["opening","enemyAtLeast"],"lore":"合肥守城时，张辽募得八百勇士，趁清晨突击孙权军。","source":"三国志·张辽传","ultimate":"zhang-liao"}]},{"name":"鲁肃","faction":"吴","grade":"精英","asset":"lu-su","station":"forest","bonus":35,"weapon":"江东长剑","style":"子敬","color":"red","skills":[{"name":"临阵调度","description":"偶数回合调度后队，本回合全军受到的伤亡减少 20%。","unlock":1,"amount":20,"targets":["guard"],"when":["even"]},{"name":"水陆协同","description":"弓兵与工兵均在阵时，本回合这两个兵种的攻击各提高 12%。","unlock":3,"amount":12,"targets":["bow","engineer"],"when":["bow","engineer"]},{"name":"指囷济军","description":"若至少两种兵在阵，粮队抵达，本回合全军减伤提高 24%。 每战一次。","unlock":5,"amount":24,"targets":["guard"],"when":["mixed2"],"lore":"周瑜带兵向鲁肃求粮，鲁肃将自家两座粮仓中的一整仓相赠。","source":"三国志·鲁肃传","ultimate":"lu-su"}]},{"name":"黄盖","faction":"吴","grade":"常备","asset":"huang-gai","station":"quarry","bonus":25,"weapon":"破垒铁鞭","style":"公覆","color":"red","skills":[{"name":"烈火攻坚","description":"偶数回合集中攻坚，本回合工兵攻击提高 42%；须有工兵在阵。","unlock":1,"amount":42,"targets":["engineer"],"when":["even"]},{"name":"火矢掩进","description":"攻打战役要地时，若工兵与弓兵均在阵，本回合弓兵攻击提高 20%。","unlock":3,"amount":20,"targets":["bow"],"when":["siege","engineer"]},{"name":"火船破垒","description":"攻打战役要地时，从第 2 回合起首次有工兵在阵，本回合全军攻击提高 24%。","unlock":5,"amount":24,"targets":["attack"],"when":["siege","second","engineer"]}]},{"name":"曹洪","faction":"魏","grade":"常备","asset":"cao-hong","station":"forest","bonus":25,"weapon":"护军长刀","style":"子廉","color":"blue","skills":[{"name":"坚壁护阵","description":"奇数回合收紧防线，本回合全军受到的伤亡减少 18%。","unlock":1,"amount":18,"targets":["guard"],"when":["odd"]},{"name":"据垒持矛","description":"采用方圆阵且有长矛兵时，本回合长矛兵攻击提高 15%。","unlock":3,"amount":15,"targets":["spear"],"when":["square"]},{"name":"断后拒敌","description":"从第 2 回合起，若敌军存兵至少为我方的两倍，首次令本回合全军受到的伤亡减少 32%。","unlock":5,"amount":32,"targets":["guard"],"when":["second","doubleEnemy"]}]},{"name":"曹操","faction":"魏","grade":"名将","asset":"cao-cao","station":"camp","bonus":40,"weapon":"倚天剑","style":"孟德","color":"blue","skills":[{"name":"分兵合势","description":"偶数回合，若至少两种兵在阵，全军攻击 +18%。","unlock":1,"amount":18,"targets":["attack"],"when":["even","mixed2"]},{"name":"整旅","description":"前两回合有长矛兵时，全军减伤 10%。","unlock":3,"amount":10,"targets":["guard"],"when":["opening","spear"]},{"name":"乌巢断粮","description":"前两回合若有骑兵，骑兵攻击提高 28%。下一回合发动「粮道已断」，全军减伤提高 18%。 每战一次。","unlock":5,"amount":28,"targets":["horse"],"when":["opening"],"lore":"官渡相持时，曹操亲率兵马夜袭乌巢，摧毁袁绍的粮屯。","source":"三国志·武帝纪","ultimate":"cao-cao","follow":{"name":"粮道已断","targets":["guard"],"amount":18}}],"role":"轻骑劫粮","roleHint":"带骑兵打前锋，截粮后下一回合掩护全军。"},{"name":"徐晃","faction":"魏","grade":"精英","asset":"xu-huang","station":"quarry","bonus":35,"weapon":"开山斧","style":"公明","color":"blue","skills":[{"name":"长驱","description":"奇数回合，工兵攻击 +30%。","unlock":1,"amount":30,"targets":["engineer"],"when":["odd"]},{"name":"开道","description":"工兵与长矛兵同在时，长矛兵攻击 +12%。","unlock":3,"amount":12,"targets":["spear"],"when":["engineer"]},{"name":"四冢解围","description":"从第二回合起，若仍有工兵，本回合工兵与长矛兵攻击提高 32%（两兵种均须在阵）。 每战一次。","unlock":5,"amount":32,"targets":["engineer","spear"],"when":["second"],"lore":"樊城被围，徐晃扬言攻围头，实际转攻四冢，破营解围。","source":"三国志·徐晃传","ultimate":"xu-huang"}]},{"name":"于禁","faction":"魏","grade":"常备","asset":"yu-jin","station":"camp","bonus":25,"weapon":"守垒枪","style":"文则","color":"blue","skills":[{"name":"整阵","description":"偶数回合且采用方圆阵，全军减伤 16%。","unlock":1,"amount":16,"targets":["guard"],"when":["even","square"]},{"name":"持节","description":"若长矛兵占我方存兵至少一半，长矛兵攻击 +12%。","unlock":3,"amount":12,"targets":["spear"],"when":["spearMajor"]},{"name":"固垒","description":"从第 3 回合起，首次仍有长矛兵，全军减伤 24%。","unlock":5,"amount":24,"targets":["guard"],"when":["third","spear"]}]},{"name":"赵云","faction":"蜀","grade":"精英","asset":"zhao-yun","station":"camp","bonus":35,"weapon":"龙胆枪","style":"子龙","color":"jade","skills":[{"name":"贯阵","description":"奇数回合，骑兵攻击 +32%。","unlock":1,"amount":32,"targets":["horse"],"when":["odd"]},{"name":"回援","description":"偶数回合若矛、骑同在，全军减伤 12%。","unlock":3,"amount":12,"targets":["guard"],"when":["even","spear","horse"]},{"name":"长坂护主","description":"我军人数少于敌军且仍有骑兵时，本回合全军减伤提高 32%。 每战一次。","unlock":5,"amount":32,"targets":["guard"],"when":["outnumbered","horse"],"lore":"长坂军败，赵云抱着幼主刘禅，保护甘夫人脱离险境。","source":"三国志·赵云传","ultimate":"zhao-yun"}]},{"name":"廖化","faction":"蜀","grade":"常备","asset":"liao-hua","station":"farm","bonus":25,"weapon":"先锋刀","style":"元俭","color":"jade","skills":[{"name":"先登","description":"第 1 回合，长矛兵攻击 +26%。","unlock":1,"amount":26,"targets":["spear"],"when":["first"]},{"name":"续阵","description":"从第 2 回合起，若长矛兵占我方存兵至少一半，全军减伤 8%。","unlock":3,"amount":8,"targets":["guard"],"when":["second","spearMajor"]},{"name":"老将督军","description":"从第 4 回合起，首次仍有长矛兵，全军攻击 +20%。","unlock":5,"amount":20,"targets":["attack"],"when":["fourth","spear"]}]},{"name":"周仓","faction":"蜀","grade":"常备","asset":"zhou-cang","station":"forest","bonus":25,"weapon":"扛旗刀","style":"周将军","color":"jade","skills":[{"name":"护旗","description":"奇数回合有长矛兵时，全军减伤 14%。","unlock":1,"amount":14,"targets":["guard"],"when":["odd","spear"]},{"name":"负重开路","description":"矛、工同在时，工兵攻击 +16%。","unlock":3,"amount":16,"targets":["engineer"],"when":["spear"]},{"name":"据桥","description":"首次敌骑多于我骑且我方有长矛兵时，长矛兵攻击 +28%。","unlock":5,"amount":28,"targets":["spear"],"when":["moreEnemyHorse"]}]},{"name":"周瑜","faction":"吴","grade":"名将","asset":"zhou-yu","station":"forest","bonus":40,"weapon":"指挥剑","style":"公瑾","color":"red","skills":[{"name":"列炬","description":"偶数回合，弓兵攻击 +36%。","unlock":1,"amount":36,"targets":["bow"],"when":["even"]},{"name":"协火","description":"弓、工同在时，工兵攻击 +18%。","unlock":3,"amount":18,"targets":["engineer"],"when":["bow"]},{"name":"赤壁纵火","description":"弓兵、工兵都在阵时，弓兵攻击提高 26%。下一回合如仍有工兵，「余火蔓营」使工兵攻击提高 32%。 每战一次。","unlock":5,"amount":26,"targets":["bow"],"when":["engineer"],"lore":"赤壁对曹军，周瑜采纳黄盖火攻之策，火船乘风引燃敌船和岸营。","source":"三国志·周瑜传","ultimate":"zhou-yu","follow":{"name":"余火蔓营","targets":["engineer"],"amount":32}}],"role":"弓工连攻","roleHint":"弓兵与工兵同阵点火，留住工兵才能打出次回合火攻。"},{"name":"太史慈","faction":"吴","grade":"精英","asset":"taishi-ci","station":"camp","bonus":35,"weapon":"猿臂弓","style":"子义","color":"red","skills":[{"name":"穿杨","description":"奇数回合，弓兵攻击 +32%。","unlock":1,"amount":32,"targets":["bow"],"when":["odd"]},{"name":"策马引弓","description":"偶数回合若弓、骑同在，骑兵攻击 +18%。","unlock":3,"amount":18,"targets":["horse"],"when":["even","bow"]},{"name":"贯棼神射","description":"首回合若有弓兵，神射引领齐发，本回合弓兵攻击提高 40%。 每战一次。","unlock":5,"amount":40,"targets":["bow"],"when":["first"],"lore":"随孙策讨贼时，太史慈一箭贯穿守卒扶楼之手，将其钉在楼梁上。","source":"三国志·太史慈传","ultimate":"taishi-ci"}]},{"name":"韩当","faction":"吴","grade":"常备","asset":"han-dang","station":"farm","bonus":25,"weapon":"江防弓","style":"义公","color":"red","skills":[{"name":"引弦","description":"偶数回合，弓兵攻击 +26%。","unlock":1,"amount":26,"targets":["bow"],"when":["even"]},{"name":"压阵","description":"采用雁行阵且有弓兵时，全军减伤 8%。","unlock":3,"amount":8,"targets":["guard"],"when":["crane","bow"]},{"name":"劲射","description":"从第 3 回合起，首次我方弓兵至少占存兵一半，全军攻击 +18%。","unlock":5,"amount":18,"targets":["attack"],"when":["third","bowMajor"]}]},{"name":"吕布","faction":"群","grade":"名将","asset":"lu-bu","station":"camp","bonus":40,"weapon":"方天戟","style":"奉先","color":"gold","skills":[{"name":"飞骑","description":"奇数回合，骑兵攻击 +38%。","unlock":1,"amount":38,"targets":["horse"],"when":["odd"]},{"name":"扬戟","description":"采用锋矢阵且有骑兵时，全军攻击 +10%。","unlock":3,"amount":10,"targets":["attack"],"when":["wedge","horse"]},{"name":"飞骑陷锋","description":"锋矢阵中骑兵至少占一半时，骑兵攻击提高 30%，当回合全军暴击率提高至 50%。 每战一次。","unlock":5,"amount":30,"targets":["horse"],"when":["wedge","horseMajor"],"lore":"吕布助袁绍击张燕，常与成廉、魏越等骑将冲入敌阵。","source":"三国志·吕布传","ultimate":"lu-bu","rule":"highCrit"}],"role":"重骑突阵","roleHint":"锋矢阵中让骑兵占半数，抢一次高暴击机会。"},{"name":"张角","faction":"群","grade":"精英","asset":"zhang-jiao","station":"farm","bonus":35,"weapon":"九节杖","style":"天公将军","color":"gold","skills":[{"name":"举旌","description":"偶数回合，若我方至少三种兵在阵，全军攻击 +20%。","unlock":1,"amount":20,"targets":["attack"],"when":["even","mixed3"]},{"name":"合众","description":"敌方存兵多于我方时，全军减伤 10%。","unlock":3,"amount":10,"targets":["guard"],"when":["outnumbered"]},{"name":"三十六方","description":"至少三种兵在阵时，各方响应，本回合全军攻击提高 28%。 每战一次。","unlock":5,"amount":28,"targets":["attack"],"when":["mixed3"],"lore":"张角将信众分为三十六方，以黄巾为标识起事。","source":"后汉书·皇甫嵩传","ultimate":"zhang-jiao"}]},{"name":"高顺","faction":"群","grade":"精英","asset":"gao-shun","station":"quarry","bonus":35,"weapon":"陷阵枪","style":"陷阵都督","color":"gold","skills":[{"name":"陷阵","description":"奇数回合，工兵攻击 +32%。","unlock":1,"amount":32,"targets":["engineer"],"when":["odd"]},{"name":"严整","description":"工、矛同在时，全军减伤 10%。","unlock":3,"amount":10,"targets":["guard"],"when":["engineer","spear"]},{"name":"陷阵摧锋","description":"采用锋矢阵且有长矛兵时，本回合长矛兵攻击提高 38%。 每战一次。","unlock":5,"amount":38,"targets":["spear"],"when":["wedge"],"lore":"高顺所部七百余人，铠甲兵器齐整，屡破敌阵，人称陷阵营。","source":"三国志·吕布传 裴注引《英雄记》","ultimate":"gao-shun"}]},{"name":"张梁","faction":"群","grade":"常备","asset":"zhang-liang","station":"farm","bonus":25,"weapon":"黄巾刀","style":"人公将军","color":"gold","skills":[{"name":"破围","description":"奇数回合，长矛兵攻击 +24%。","unlock":1,"amount":24,"targets":["spear"],"when":["odd"]},{"name":"结屯","description":"至少三种兵在阵时，长矛兵攻击 +12%。","unlock":3,"amount":12,"targets":["spear"],"when":["mixed3"]},{"name":"背水","description":"我方存兵首次少于敌方一半时，全军减伤 24%。","unlock":5,"amount":24,"targets":["guard"],"when":["underHalfEnemy"]}]},{"name":"侯成","faction":"群","grade":"常备","asset":"hou-cheng","station":"forest","bonus":25,"weapon":"游骑槊","style":"并州骑将","color":"gold","skills":[{"name":"游骑","description":"偶数回合，骑兵攻击 +26%。","unlock":1,"amount":26,"targets":["horse"],"when":["even"]},{"name":"探路","description":"前两回合若敌阵克我阵且我方有骑兵，全军减伤 10%。","unlock":3,"amount":10,"targets":["guard"],"when":["opening","countered","horse"]},{"name":"绕营","description":"从第 2 回合起，首次敌阵中弓兵多于长矛兵且我方有骑兵，骑兵攻击 +28%。","unlock":5,"amount":28,"targets":["horse"],"when":["second","enemyBowOverSpear"]}]}]');
function weeklyTactic(id, turn, opening, live, formation) {
  let met, crew, label, percent;
  if (id === "weekly-fire" && turn === 2) {
    met = opening.bow >= 16;
    crew = "出发弓兵 " + opening.bow + " / 16";
    label = "火船撞阵";
    percent = 55;
  } else if (id === "weekly-cables" && turn === 2) {
    met = live.engineer >= 8 && live.spear >= 8;
    crew = "存活工兵 " + live.engineer + " / 8 · 长矛兵 " + live.spear + " / 8";
    label = "铁索封江";
    percent = 65;
  } else if (id === "weekly-landing" && turn <= 2) {
    met = formation === "square" && live.spear >= 12;
    crew = (formation === "square" ? "方圆阵已列阵" : "需方圆阵") + " · 存活长矛兵 " + live.spear + " / 12";
    label = "突骑反扑";
    percent = 50;
  } else return null;
  return { met, crew, label, side: "enemy", percent: met ? 0 : percent, weekly: true, fullPercent: percent };
}
const riverPlans = {
  "weekly-fire": { power: 10, focus: ["bow"], shape: 2, skill: "引火连舟", hint: "火船瞄准弓兵聚集的四格，分散弓兵或用工兵掩护。", army: { spear: 14, horse: 12, engineer: 6, bow: 16 }, formation: "wedge" },
  "weekly-cables": { power: 18, focus: ["engineer", "spear"], shape: 1, skill: "横索扫阵", hint: "铁索营横扫前排，优先压制工兵和矛兵，保留后排断缆人手。", army: { spear: 17, horse: 6, engineer: 17, bow: 8 }, formation: "crane" },
  "weekly-landing": { power: 24, focus: ["bow", "horse"], shape: 0, skill: "轻骑穿营", hint: "突骑优先贯穿弓骑所在纵列，同路前排放矛兵可护住后军。", army: { spear: 26, horse: 6, engineer: 6, bow: 10 }, formation: "square" }
};
function riverOrder(plan2, ready, targets2) {
  const options = [];
  for (const u of ready) {
    for (const aim of u.shape === 2 ? [0, 1, 3, 4] : [0]) {
      const hits = targets2(u, aim);
      if (!hits.length) continue;
      const score = hits.reduce((sum2, t) => sum2 + 1 + (plan2.focus.includes(t.type) ? 2 : 0) + (t.hp <= 2 ? 0.5 : 0), 0);
      options.push({ id: u.id, aim, count: hits.length, score });
    }
  }
  return options.sort((a, b) => b.score - a.score)[0] || { id: null, aim: 0 };
}
const relic = (name, stat, value) => ({ name, stat, value });
const story = [
  {
    id: "bell",
    name: "空车夜归",
    enemy: "劫粮游骑",
    region: "west",
    art: "chengdu-field",
    formation: "wedge",
    battlefield: "plain",
    soldiers: [6, 12, 4, 4],
    limit: 48,
    loot: relic("铜雀铃", "opening", 28),
    intro: "三更，青川城下只回来一匹驮马。马鞍上的铜铃还缠着半截染血的粮袋，蹄印一路向北。",
    ending: "驮马认出了老车夫。车夫说，粮队被逼上了旧栈道。有人在桥头举着青川的令旗。",
    hint: "敌骑绕后。把长矛兵放在同路前排，保护后方武将。",
    plan: [22, 6, 8, 12]
  },
  {
    id: "bridge",
    name: "栈桥疑旗",
    enemy: "山道伏弩",
    region: "west",
    art: "front-west",
    formation: "crane",
    battlefield: "pass",
    soldiers: [8, 4, 6, 16],
    limit: 48,
    loot: relic("护心镜", "guard", 18),
    intro: "那面旗的绣线反了。第一辆粮车刚到桥心，崖上便亮起火把。车夫伏在车辕下，朝你挥手。",
    ending: "桥头旗手扔下了假印和一张渡口的船单。末行写着「天亮前，一把火烧净」。",
    hint: "栈道不利骑兵。用锋矢阵克制雁行阵，工兵能掩护身后一格。",
    plan: [12, 6, 12, 18]
  },
  {
    id: "ferry",
    name: "火照江津",
    enemy: "截江别部",
    region: "east",
    art: "hengjiang-field",
    formation: "square",
    battlefield: "fort",
    soldiers: [12, 4, 14, 10],
    limit: 48,
    loot: relic("青川印", "attack", 16),
    intro: "江雾散了，渡口的木垒后排着十几辆粮车。守军在泼油，老车夫却指着水下的暗桩。",
    ending: "暗桩倒下，粮船顺水入城。老车夫把一枚旧印交给你，印底刻着九层楼阁。城北的试炼塔开门了。",
    hint: "关隘使工兵增伤 30%。雁行阵克制方圆阵，先破木垒。",
    plan: [10, 6, 18, 14]
  }
];
const seals = {
  breach: { name: "联营", goal: "首轮击溃至少一名敌将", percent: 35 },
  shelter: { name: "乱心", goal: "第二轮开始时我方三将均在场", percent: 40 },
  rush: { name: "背水", goal: "首轮击退四分之一敌军", percent: 45 }
};
const tower = [
  ["oak", "伏林", "林中伏兵", "woods", "crane", [10, 5, 9, 20], 56, "shelter", [14, 8, 12, 22], relic("流云佩", "finisher", 35)],
  ["wall", "铁壁", "重甲军", "fort", "square", [17, 5, 18, 8], 56, "rush", [12, 6, 22, 16], relic("玄铁符", "guard", 23)],
  ["storm", "黄天", "张角", "heights", "crane", [12, 6, 10, 22], 60, "breach", [12, 10, 12, 26], relic("太平残卷", "rage", 30), ["zhang-jiao", "zhang-liang", "hou-cheng"], 3],
  ["cliff", "栈道", "险道枪阵", "pass", "square", [24, 8, 16, 8], 66, "breach", [18, 6, 16, 26], relic("山河图", "opening", 42)],
  ["wind", "追风", "轻骑前锋", "plain", "wedge", [10, 30, 8, 12], 70, "shelter", [32, 10, 10, 18], relic("白马缨", "attack", 20)],
  ["ford", "逍遥津", "张辽", "plain", "wedge", [12, 28, 10, 14], 76, "rush", [34, 12, 12, 18], relic("虎贲令", "ultimate", 45), ["zhang-liao", "xu-huang", "yu-jin"], 5],
  ["ember", "烽烟", "烈火营", "woods", "crane", [13, 9, 14, 34], 82, "rush", [20, 14, 16, 32], relic("赤羽扇", "rage", 60)],
  ["gate", "陷阵", "高顺", "fort", "square", [24, 10, 28, 14], 88, "shelter", [18, 10, 34, 26], relic("玄武镜", "guard", 30), ["gao-shun", "hou-cheng", "zhang-liang"], 5],
  ["peak", "无双", "吕布", "plain", "wedge", [22, 44, 12, 22], 96, "breach", [44, 14, 14, 24], relic("飞将金印", "attack", 28), ["lu-bu", "gao-shun", "hou-cheng"], 7]
].map(([id, name, enemy, battlefield, formation, soldiers, limit, seal, plan2, loot, foes, level], i) => ({
  id,
  name,
  enemy,
  battlefield,
  formation,
  soldiers,
  limit,
  seal,
  plan: plan2,
  loot,
  foes,
  level,
  floor: i + 1,
  power: [4, 8, 18, 22, 26, 32, 36, 42, 50][i],
  region: "central",
  art: { woods: "forest-field", fort: "quarry-field", pass: "front-west", heights: "front-central" }[battlefield] || "front-camp",
  ending: i === 8 ? "九层灯火尽明。飞将金印归你，试炼塔已全部通关。" : "守军让开石阶，上一层的号角已经响起。"
}));
const chapters = [...story, ...tower];
const chapterById = (id) => chapters.find((c) => c.id === id);
const cleared = (state, id) => {
  var _a, _b;
  return Number.isInteger((_b = (_a = state.journey) == null ? void 0 : _a.won) == null ? void 0 : _b[id]);
};
function unlocked(state, chapter) {
  const i = chapters.indexOf(chapter);
  return i === 0 || i > 0 && cleared(state, chapters[i - 1].id);
}
function worn(state, id) {
  var _a, _b, _c;
  const key2 = (_b = (_a = state.journey) == null ? void 0 : _a.wear) == null ? void 0 : _b[id];
  return key2 && cleared(state, key2) ? (_c = chapterById(key2)) == null ? void 0 : _c.loot : void 0;
}
function towerOrder(s) {
  const key2 = s.field.site.seal, rule = seals[key2];
  if (!rule || s.round !== 2) return null;
  const live = (side) => s.units.filter((u) => u.side === side && u.i < 3 && u.hp).length;
  const lost2 = s.units.slice(7).reduce((n, u) => n + u.max - u.hp, 0);
  const need = Math.ceil(s.units.slice(7).reduce((n, u) => n + u.max, 0) / 4);
  const met = key2 === "breach" ? live(1) < 3 : key2 === "shelter" ? live(0) === 3 : lost2 >= need;
  const result = key2 === "breach" ? "击溃敌将 " + (3 - live(1)) + " / 1" : key2 === "shelter" ? "我方在场 " + live(0) + " / 3" : "击退 " + lost2 + " / " + need;
  return { label: rule.name, crew: result, side: "enemy", percent: met ? 0 : rule.percent, met, tower: true };
}
const formations$1 = { "power": 35, "critical": 4 };
const terrain = { "pass": { "name": "栈道", "units": { "horse": -25 }, "formations": { "wedge": -8, "square": 8 }, "note": "地势狭窄，骑兵难以冲锋" }, "heights": { "name": "高地", "units": { "bow": 15 }, "formations": { "crane": 6 }, "note": "弓队居高临下" }, "fort": { "name": "关隘", "units": { "engineer": 30 }, "formations": { "square": 8 }, "note": "工兵破垒，方圆阵依垒稳守" }, "woods": { "name": "林地", "units": { "horse": -12 }, "formations": { "crane": 10 }, "note": "雁行阵可借林设伏" }, "plain": { "name": "平原", "units": {}, "formations": {}, "note": "各兵种可正常展开" } };
const sites$2 = { "shu-bandits": "pass", "shu-pass": "fort", "jiange": "fort", "qishan-quarry": "pass", "wan-quarry": "heights", "jianye-quarry": "heights", "xiangyang": "fort", "hefei": "fort", "pine-woods": "woods", "cedar-woods": "woods", "cloud-woods": "woods", "ridge-mine": "heights", "news-convoy": "pass", "shuangshao": "woods", "tiesuo": "fort", "qishanlei": "fort", "shuanglei": "fort", "convoy-valley": "pass", "convoy-ridge": "heights" };
const land = { "wood": "woods", "food": "plain", "stone": "heights" };
const bonds$1 = [{ "id": "shu-tigers", "name": "蜀汉五虎", "members": ["guan-yu", "zhao-yun"], "effect": { "stat": "attack", "percent": 8 } }, { "id": "wei-commanders", "name": "魏武良将", "members": ["zhang-liao", "yu-jin", "xu-huang"], "effect": { "stat": "guard", "percent": 15, "turns": 1 } }, { "id": "wu-veterans", "name": "江东虎臣", "members": ["huang-gai", "han-dang", "taishi-ci"], "effect": { "stat": "bow", "percent": 12 } }, { "id": "yellow-turbans", "name": "黄巾余部", "members": ["zhang-jiao", "zhang-liang"], "effect": { "stat": "spear", "percent": 12, "turns": 2 } }];
const specialties$1 = { "zhuge-liang": "engineer", "guan-yu": "spear", "zhang-liao": "horse", "lu-su": "engineer", "huang-gai": "engineer", "cao-hong": "spear", "cao-cao": "horse", "xu-huang": "spear", "yu-jin": "spear", "zhao-yun": "horse", "liao-hua": "spear", "zhou-cang": "spear", "zhou-yu": "bow", "taishi-ci": "bow", "han-dang": "bow", "lu-bu": "horse", "zhang-jiao": "bow", "gao-shun": "engineer", "zhang-liang": "spear", "hou-cheng": "horse" };
const specialtyPower = 5;
const data = {
  formations: formations$1,
  terrain,
  sites: sites$2,
  land,
  bonds: bonds$1,
  specialties: specialties$1,
  specialtyPower
};
const terrains = data.terrain;
const sites$1 = data.sites;
const lands = data.land;
const specialties = data.specialties;
const bonds = data.bonds;
const titles = { attack: "全军攻击", guard: "全军减伤", spear: "长矛兵攻击", horse: "骑兵攻击", engineer: "工兵攻击", bow: "弓兵攻击" };
const formationEdge = data.formations;
const signed = (value) => (value > 0 ? "+" : "") + value + "%";
function terrainFor(target) {
  return terrains[target.battlefield || lands[target.land || ""]];
}
function siteBattlefield(id, explicit, worldSite = false) {
  return explicit || sites$1[id] || (worldSite ? "plain" : void 0);
}
const officerBonds = (asset) => bonds.filter((bond) => bond.members.includes(asset));
function historicalBonds(team) {
  if (team.length < 2) return [];
  return officerBonds(team[0].asset).filter((bond) => team.slice(1).some((h) => bond.members.includes(h.asset)));
}
function describeEffect(effect) {
  const duration = effect.turns === 1 ? "首回合" : effect.turns ? "前 " + effect.turns + " 回合" : "";
  return duration + titles[effect.stat] + " " + signed(effect.percent);
}
function unitSpecialties(team) {
  const byUnit = /* @__PURE__ */ new Map();
  for (const officer2 of team) {
    const stat = specialties[officer2.asset];
    if (stat && !byUnit.has(stat)) byUnit.set(stat, { stat, percent: data.specialtyPower, name: officer2.name, asset: officer2.asset });
  }
  return [...byUnit.values()];
}
function activeEffects(team, army) {
  const applies = (stat) => stat === "attack" || stat === "guard" || (army == null ? void 0 : army[stat]) > 0;
  return {
    bonds: historicalBonds(team).map(({ id, name, effect }) => ({ id, name, text: describeEffect(effect), active: applies(effect.stat) })),
    specialties: unitSpecialties(team).map((effect) => ({ ...effect, text: describeEffect(effect), active: applies(effect.stat) }))
  };
}
const sum = (army) => Object.values(army).reduce((a, b) => a + b, 0);
const doctrines = {
  魏: ["军纪", "前两回合减伤 5%", "前两回合减伤 9%，方圆阵延至第三回合"],
  蜀: ["同袍", "长矛兵攻击 +8%", "长矛兵攻击 +12%，矛骑同阵时骑兵也 +12%"],
  吴: ["协射", "弓兵攻击 +8%", "弓兵攻击 +12%，弓工同阵时工兵也 +12%"],
  群: ["争先", "首回合全军攻击 +8%", "首回合全军攻击 +12%，敌多于我时改为 +18%"]
};
function alliance(team) {
  for (const { faction } of team) {
    const count2 = team.filter((h) => h.faction === faction).length;
    if (count2 >= 2) return { faction, count: count2, name: doctrines[faction][0], description: doctrines[faction][count2 === 3 ? 2 : 1] };
  }
  return null;
}
const labels = { attack: "全军攻击", guard: "全军减伤", spear: "长矛兵攻击", horse: "骑兵攻击", engineer: "工兵攻击", bow: "弓兵攻击" };
function resolveRound(team, c, used, pactGuard = 0, previous = [], includeBonds = true) {
  const { army: a, enemy: e, turn: t } = c, allies = sum(a), enemies = sum(e);
  const kinds2 = Object.values(a).filter((n) => n > 0).length;
  const tests = {
    even: t % 2 === 0,
    odd: t % 2 === 1,
    first: t === 1,
    opening: t <= 2,
    second: t >= 2,
    third: t >= 3,
    fourth: t >= 4,
    mixed2: kinds2 >= 2,
    mixed3: kinds2 >= 3,
    siege: c.siege,
    edge: c.edge,
    countered: c.countered,
    square: c.formation === "square",
    wedge: c.formation === "wedge",
    crane: c.formation === "crane",
    wounded: allies * 2 <= c.start,
    outnumbered: enemies > allies,
    enemyAtLeast: enemies >= allies,
    doubleEnemy: enemies >= allies * 2,
    underHalfEnemy: enemies > allies * 2,
    moreEnemyHorse: e.horse > a.horse,
    enemyBowOverSpear: e.bow > e.spear,
    enemyBows: e.bow * 3 >= enemies,
    enemyEngineers: e.engineer * 4 >= enemies,
    horseMajor: a.horse * 2 >= allies,
    spearMajor: a.spear * 2 >= allies,
    bowMajor: a.bow * 2 >= allies
  };
  const raw = { attack: 0, guard: Math.round(pactGuard * 100), spear: 0, horse: 0, engineer: 0, bow: 0 };
  const events2 = [];
  const passives = [];
  const rules = /* @__PURE__ */ new Set();
  const ruleText = { cancelEdge: "抵消敌军本回合克阵优势", denyCrit: "封住敌军本回合暴击", highCrit: "本回合暴击率升至 50%" };
  const present = (key2) => key2 === "guard" || key2 === "attack" || a[key2] > 0;
  function cast(caster, asset, name, targets2, amount, ultimate, note = "") {
    for (const target of targets2) raw[target] += amount;
    events2.push({
      ...ultimate ? { ultimate } : {},
      caster,
      asset,
      name,
      skillKind: targets2.includes("guard") ? "guard" : targets2.includes("attack") ? "attack" : "unit",
      detail: targets2.map((k) => labels[k] + " +" + amount + "%").join("、") + (note ? " · " + note : "")
    });
  }
  for (const h of team) for (const s of h.skills) {
    if (s.follow && previous.some((e2) => e2.ultimate === s.ultimate && e2.caster === h.name) && s.follow.targets.every(present)) {
      cast(h.name, h.asset, s.follow.name, s.follow.targets, s.follow.amount, void 0, s.name + "后续");
    }
    if (used.has(s.name) || !s.when.every((k) => {
      var _a;
      return (_a = tests[k]) != null ? _a : a[k] > 0;
    })) continue;
    if (!s.targets.every(present)) continue;
    if (s.rule) rules.add(s.rule);
    const note = s.rule ? ruleText[s.rule] : s.follow ? "下一回合 · " + s.follow.name : "";
    cast(h.name, h.asset, s.name, s.targets, s.amount, s.ultimate, note);
    if (s.unlock === 5) used.add(s.name);
  }
  const bond = alliance(team);
  if (bond) {
    const three = bond.count === 3;
    const add = (targets2, n) => cast(bond.faction + "军", "", bond.name, targets2, n);
    if (bond.faction === "魏" && (t <= 2 || three && t === 3 && c.formation === "square")) add(["guard"], three ? 9 : 5);
    if (bond.faction === "群" && t === 1) add(["attack"], three ? enemies > allies ? 18 : 12 : 8);
    if (bond.faction === "蜀" && a.spear) add(three && a.horse ? ["spear", "horse"] : ["spear"], three ? 12 : 8);
    if (bond.faction === "吴" && a.bow) add(three && a.engineer ? ["bow", "engineer"] : ["bow"], three ? 12 : 8);
  }
  if (includeBonds) for (const { name, effect } of historicalBonds(team)) {
    if (!present(effect.stat) || effect.turns && t > effect.turns) continue;
    raw[effect.stat] += effect.percent;
    passives.push({ name, detail: labels[effect.stat] + " +" + effect.percent + "%" });
  }
  for (const { stat, percent } of unitSpecialties(team)) {
    if (present(stat)) raw[stat] += percent;
  }
  const caps = [];
  const bonuses = {};
  for (const [key2, value] of Object.entries(raw)) {
    const limit = key2 === "attack" ? 45 : key2 === "guard" ? 60 : 75;
    bonuses[key2] = Math.min(value, limit) / 100;
    if (value > limit) caps.push(labels[key2] + " " + value + "% → " + limit + "%");
  }
  return { events: events2, passives, bonuses, caps, rules };
}
const tactics$1 = {
  food: { name: "掠粮突骑", turns: 1, percent: 30, counter: "spear", side: "enemy", weights: { spear: 2, horse: 6, engineer: 1, bow: 1 } },
  wood: { name: "林间伏弩", turns: 2, percent: 22, counter: "horse", side: "enemy", weights: { spear: 2, horse: 1, engineer: 1, bow: 6 } },
  stone: { name: "据垒固守", turns: 2, percent: 28, counter: "engineer", side: "ally", weights: { spear: 6, horse: 1, engineer: 2, bow: 1 } }
};
function tacticFor(land2) {
  return land2 && tactics$1[land2];
}
function tacticAt(land2, turn, army) {
  const tactic = tacticFor(land2);
  if (!tactic || turn > tactic.turns) return null;
  const total = Object.values(army).reduce((sum2, n) => sum2 + n, 0);
  const count2 = army[tactic.counter] || 0;
  return {
    name: tactic.name,
    side: tactic.side,
    counter: tactic.counter,
    count: count2,
    total,
    blocked: total > 0 && count2 * 3 >= total,
    modifier: tactic.side === "ally" ? -tactic.percent : tactic.percent
  };
}
const starCosts = [10, 20, 30, 50];
const maxStars = starCosts.length + 1;
const shardsPerCopy = 10;
const commandPerStar = 5;
const skillPerStar = 3;
function skillPower(skill, rank, stars) {
  return skill.amount + (skill.unlock === 1 ? (rank - 1) * 8 : 0) + (stars - 1) * skillPerStar;
}
function remainingShards(stars, shards) {
  return Math.max(0, starCosts.slice(stars - 1).reduce((sum2, cost) => sum2 + cost, 0) - shards);
}
function officerProfile(index, progress, skin = false) {
  const hero = officers[index];
  return {
    index,
    name: hero.name,
    asset: hero.asset,
    weapon: progress.weapon ? hero.weapon : null,
    level: progress.level,
    stars: progress.stars,
    attack: ((progress.level - 1) * 5 + progress.weapon * 7 + (progress.stars - 1) * commandPerStar) / 100,
    faction: hero.faction,
    skin,
    skills: hero.skills.filter((s) => s.unlock <= progress.level).map((s) => ({ ...s, amount: skillPower(s, progress.skill, progress.stars) }))
  };
}
const interceptOrders = { volley: "压弩营", fire: "断火船", wall: "破后垒" };
const sites = [
  ["liangdao", 4, "west", "汉中西粮田", "劫粮游骑", "food", [105.5, 33.7], "wedge", [4, 16, 3, 5], "首回合骑兵突袭 +30%。长矛占三分之一可截停。"],
  ["chiying", 4, "west", "赤缨掠粮骑", "赤缨骑督", null, [106.5, 34.1], "wedge", [6, 19, 3, 6], "第 2 回合回马再袭 +40%。届时仍有三分之一长矛兵即可截停。"],
  ["linkou", 5, "west", "秦岭林口", "林口伏弩营", "wood", [107.8, 33.6], "crane", [6, 4, 4, 26], "前两回合伏弩 +22%。当回合骑兵占三分之一即可破解。"],
  ["shuangshao", 5, "west", "双哨伏弩营", "双哨弩尉", null, [108.6, 34.1], "crane", [9, 4, 7, 28], "首轮伏弩可用骑兵破解。第 2 回合拒马令我军命中威力 −30%，出发时工兵占四分之一可拆除。"],
  ["shoubu", 6, "central", "汉水桥头石场", "汉水守埠军", "stone", [111.7, 31.55], "square", [34, 4, 8, 10], "首轮桥栅令我军命中威力 −25%。工兵占四分之一可破栅。"],
  ["tiesuo", 6, "central", "铁索锁津营", "锁津都尉", null, [112.9, 31.6], "square", [40, 6, 8, 12], "首轮锁江令我军命中威力 −30%。工兵占四分之一可拆索，也可用减伤将守过首轮。"],
  ["mengchong", 7, "east", "柴桑船材林", "柴桑艨艟队", "wood", [115.35, 30.05], "wedge", [12, 6, 40, 18], "第 2 回合接舷 +30%。弓兵克制船上工兵，适合先射。"],
  ["huochuan", 7, "east", "横江火船营", "横江火船督", null, [116.55, 30.1], "wedge", [16, 8, 42, 22], "首轮举火，第 2 回合火攻 +40%。出发时弓兵占三分之一可截火，否则工兵占四分之一可减半。"],
  ["qishanlei", 8, "west", "祁山隘口石场", "祁山重垒军", "stone", [104.8, 34.25], "square", [54, 6, 20, 20], "前两回合外垒令我军命中威力 −28%，第 3 回合自行失效。"],
  ["shuanglei", 8, "west", "双垒轮戍军", "轮戍营督", null, [105.35, 34.75], "square", [61, 8, 23, 24], "首两轮外垒减威 28%，工兵占四分之一可拆。第 3 回合仍有工兵与长矛可破内垒，否则该轮减威 35%。"],
  ["lunzhen", 9, "east", "淮南屯田", "淮南轮阵军", "food", [116.15, 32.35], "crane", [39, 35, 18, 40], "首轮雁行，第 2 回合起换方圆阵。可抢第一轮，也可把输出留到换阵后。"],
  ["poxiao", 9, "east", "合肥破晓营", "张辽", null, [117.8, 32.6], "wedge", [36, 69, 15, 30], "张辽亲领。前两轮我军人数不少于敌军时，他可发动一次八百破晓，全军攻击 +26%。"],
  ["lianying", 10, "east", "濡须联营粮仓", "濡须联营军", "food", [117.45, 31.25], "crane", [48, 24, 44, 52], "第一轮弩射 +20%，第二轮接舷 +25%，第三轮起转方圆固守。"],
  ["sanying", 10, "east", "濡须三营都督", "濡须都督", null, [118.3, 30.9], "crane", [54, 22, 54, 62], "首轮齐射 +30%，次轮火攻 +40%，第三轮结垒使我军减威 35%。出征可选一道截令，对应兵种至少占四分之一。"]
];
const veteranSites = Object.fromEntries(sites.map(([id, level, region, name, enemy, land2, geo, formation, army, scouting]) => {
  const total = army.reduce((a, b) => a + b), elite2 = !land2;
  const target = {
    name,
    enemy,
    region,
    level,
    geo,
    formation,
    troops: total,
    veteran: id,
    elite: elite2,
    scouting,
    kind: elite2 ? "精英营寨" : { food: "粮田", wood: "林地", stone: "矿场" }[land2],
    defenders: { spear: army[0], horse: army[1], engineer: army[2], bow: army[3] },
    march: 4e3 + level * 1300,
    loot: land2 ? { [land2]: level * 48 } : { food: level * 24, stone: level * 12 },
    ...land2 ? { land: land2, yield: 6 * level + 3 } : {},
    ...elite2 ? { firstTickets: level < 7 ? 1 : level < 10 ? 2 : 3 } : {}
  };
  if (id === "poxiao") {
    const index = officers.findIndex((h) => h.name === "张辽");
    target.opposition = [officerProfile(index, { level: 5, stars: 1, skill: 1, weapon: 0 })];
  }
  return [id, target];
}));
const orderedTarget = (target, order) => (target == null ? void 0 : target.veteran) === "sanying" ? { ...target, order: Object.hasOwn(interceptOrders, order) ? order : "volley" } : target;
function roundFormation(t, turn) {
  if (t.veteran === "lunzhen" && turn >= 2 || ["sanying", "lianying"].includes(t.veteran) && turn >= 3) return "square";
  return t.formation;
}
function veteranMove(t, turn, start, live) {
  const n = Object.values(start).reduce((a, b) => a + b), left = Object.values(live).reduce((a, b) => a + b);
  const hit = (label, side, percent, met = false, crew = "按军令发动") => ({ label, side, percent, met, crew, veteran: true });
  const counter = (label, side, power, met, crew) => hit(label, side, met ? 0 : power, met, crew);
  switch (t.veteran) {
    case "liangdao":
    case "chiying":
      if (turn === (t.elite ? 2 : 1)) return counter(t.elite ? "回马再袭" : "掠粮突袭", "enemy", t.elite ? 40 : 30, live.spear * 3 >= left, "本轮长矛 " + live.spear + "/" + left);
      break;
    case "shuangshao":
      if (turn === 2) return counter("第二哨拒马", "ally", -30, start.engineer * 4 >= n, "出发工兵 " + start.engineer + "/" + n);
    // The outer sentry uses the same opening volley as the ordinary garrison.
    case "linkou":
      if (turn <= 2) return counter("林口伏弩", "enemy", 22, live.horse * 3 >= left, "本轮骑兵 " + live.horse + "/" + left);
      break;
    case "shoubu":
    case "tiesuo":
      if (turn === 1) return counter(t.elite ? "铁索锁江" : "桥栅拒渡", "ally", t.elite ? -30 : -25, start.engineer * 4 >= n, "出发工兵 " + start.engineer + "/" + n);
      break;
    case "mengchong":
      if (turn === 2) return hit("艨艟接舷", "enemy", 30);
      break;
    case "huochuan":
      if (turn === 1) return hit("江上举火", "enemy", 0, false, "下回合火船抵达");
      if (turn === 2) {
        const bow = start.bow * 3 >= n, cut = start.engineer * 4 >= n;
        return hit("横江火攻", "enemy", bow ? 0 : cut ? 20 : 40, bow || cut, bow ? "弓手截火" : cut ? "工兵断缆，火攻减半" : "引船撞阵");
      }
      break;
    case "qishanlei":
    case "shuanglei":
      if (turn <= 2) return counter("外垒", "ally", -28, t.elite && start.engineer * 4 >= n, t.elite ? "出发工兵 " + start.engineer + "/" + n : "第 3 回合撤垒");
      if (turn === 3 && t.elite) return counter("内垒", "ally", -35, live.engineer > 0 && live.spear > 0, "本轮工 " + live.engineer + "、矛 " + live.spear);
      break;
    case "lianying":
    case "sanying": {
      if (turn > 3) return;
      const [order, unit, label, side, power] = [["volley", "horse", "江岸齐射", "enemy", t.elite ? 30 : 20], ["fire", "bow", "中军火船", "enemy", t.elite ? 40 : 25], ["wall", "engineer", "后营结垒", "ally", t.elite ? -35 : 0]][turn - 1];
      const chosen = t.elite && (t.order || "volley") === order;
      return counter(label, side, power, chosen && start[unit] * 4 >= n, chosen ? interceptOrders[order] + " · 对应兵种 " + start[unit] + "/" + n : t.elite ? "此营未截令" : "联营军令");
    }
  }
}
officers.map((h, index) => ({ ...h, index })).filter((h) => h.grade === "名将" || h.grade === "精英");
const troops = { spear: "矛兵", horse: "骑兵", bow: "弓兵", engineer: "工兵" };
const layouts = [
  { name: "锋矢阵", slots: [3, 1, 7, 0, 2, 8, 4] },
  { name: "雁行阵", slots: [4, 2, 6, 1, 3, 7, 0] },
  { name: "方圆阵", slots: [5, 3, 8, 1, 0, 6, 4] }
];
const tactics = {
  "zhao-yun": ["龙胆贯阵", 0, "horse", "back"],
  "guan-yu": ["青龙横扫", 1, "spear", "full"],
  "zhou-yu": ["赤壁业火", 2, "bow", "crowd"],
  "zhang-liao": ["突骑穿阵", 0, "horse", "full"],
  "cao-cao": ["横槊扫阵", 1, "spear", "leader"],
  "xu-huang": ["火矢连营", 2, "engineer", "wall"],
  "zhuge-liang": ["八阵奇谋", 2, "engineer", "leader"],
  "lu-su": ["借势合击", 2, "bow", "wounded"],
  "huang-gai": ["铁索横江", 1, "engineer", "wall"],
  "cao-hong": ["持盾断后", 1, "spear", "wounded"],
  "yu-jin": ["整军压阵", 1, "spear", "crowd"],
  "liao-hua": ["先锋开道", 0, "spear", "wall"],
  "zhou-cang": ["据桥横斩", 1, "spear", "horse"],
  "taishi-ci": ["贯棼神射", 0, "bow", "leader"],
  "han-dang": ["劲弩齐发", 2, "bow", "horse"],
  "lu-bu": ["飞骑陷锋", 0, "horse", "crowd"],
  "zhang-jiao": ["黄天雷动", 2, "bow", "full"],
  "gao-shun": ["陷阵摧锋", 1, "engineer", "full"],
  "zhang-liang": ["背水破围", 0, "spear", "wounded"],
  "hou-cheng": ["轻骑绕营", 0, "horse", "wounded"]
};
const bonusText = { back: "对后排", full: "对满兵", crowd: "命中至少三队", leader: "对将领", wall: "对矛兵、工兵", horse: "对骑兵", wounded: "对残损队伍" };
const generals = Object.fromEntries(officers.map(({ asset: key2, name, faction, grade, skills }) => {
  const [skill, shape, affinity, bonus] = tactics[key2];
  return [key2, { key: key2, name, faction, skill, shape, affinity, bonus, passive: skills[1].name, ultimate: skills[2].name, spell: grade !== "常备" }];
}));
const count$1 = (army) => Object.keys(troops).reduce((n, k) => n + army[k], 0);
function remaining(d) {
  const left = { ...d.army };
  for (const g of d.guards) left[g.type] -= g.size;
  return left;
}
function issue(d) {
  if (!Number.isInteger(d.layout) || !layouts[d.layout]) return "请选择阵型";
  if (d.team.length !== 3 || new Set(d.team).size !== 3 || d.team.some((k) => !Object.hasOwn(generals, k))) return "请选择三位不同武将";
  if (d.levels && (!Array.isArray(d.levels) || d.levels.length !== 3 || d.levels.some((n) => !Number.isInteger(n) || n < 1 || n > 10))) return "武将等级须为 1 至 10 级";
  const total = count$1(d.army);
  if (Object.keys(troops).some((k) => !Number.isInteger(d.army[k]) || d.army[k] < 0 || d.army[k] % 5) || total < 15 || total > 100) return "请配 15 至 100 人，每次调整 5 人";
  if (d.guards.length !== 3 || d.guards.some((g) => !Object.hasOwn(troops, g.type) || ![5, 10, 15, 20, 25].includes(g.size))) return "每将需 5 至 25 名亲卫";
  for (const [k, n] of Object.entries(remaining(d))) if (n < 0) return troops[k] + "缺 " + -n + " 人，请调整亲卫或配兵";
  return "";
}
function muster(d) {
  const error = issue(d);
  if (error) throw Error(error);
  const left = remaining(d);
  return [
    ...d.team.map((key2, i) => {
      var _a, _b;
      return { ...generals[key2], level: (_b = (_a = d.levels) == null ? void 0 : _a[i]) != null ? _b : 5, type: d.guards[i].type, max: d.guards[i].size };
    }),
    ...Object.entries(troops).map(([key2, name]) => ({ key: key2, name, type: key2, max: left[key2] }))
  ];
}
const gridFormations = ["wedge", "crane", "square"];
const acceptsGrid = (t) => !!t && !t.archived && !t.respawn && !t.road && !t.news;
function fieldArmy(s, side, force = 0) {
  const army = { spear: 0, horse: 0, bow: 0, engineer: 0 };
  for (const u of s.units) if (u.side === side && (u.force || 0) === force) army[u.type] += u.hp;
  return army;
}
function fieldRules(b, target, team, army, formation, bonus, pact) {
  const terrain2 = terrainFor(target) || { name: "平原", note: "无额外地形修正", units: {}, formations: {} };
  const site = { seal: target.seal, weekly: target.weekly, veteran: target.veteran, elite: !!target.elite, formation: target.formation, order: target.order };
  const formationNames = Object.fromEntries(gridFormations.map((k) => [k, b.formations[k].name]));
  const counters = Object.fromEntries(b.unitIds.map((k) => [k, b.unitTypes[k].beats]));
  return {
    terrain: terrain2,
    formationNames,
    counters,
    formations: structuredClone(b.formations),
    site,
    formation,
    team: team.map(({ asset, name, faction }) => ({ asset, name, faction, skills: [] })),
    army: { ...army },
    campaign: !!target.campaign,
    land: target.terrain,
    bonus: bonus + (target.supplyAttack || 0),
    enemyBonus: target.enemyBonus || 0,
    pactGuard: (pact == null ? void 0 : pact.guard) || 0
  };
}
function fieldRound(s, force = 0) {
  const f = force === 3 ? s.flankField : force ? s.aidField : s.field, turn = s.round, army = fieldArmy(s, 0, force), enemy = fieldArmy(s, 1);
  const formation = f.formation, enemyFormation = roundFormation(f.site, turn);
  const tactic = tacticAt(f.land, turn, army);
  const water = f.site.seal ? towerOrder(s) : f.site.weekly ? weeklyTactic(f.site.weekly, turn, f.army, army, formation) : f.site.veteran === "poxiao" && turn === 1 && count$1(army) >= count$1(enemy) ? { label: "八百破晓", side: "enemy", percent: 26, crew: "我军不占人数劣势，张辽抢攻" } : veteranMove(f.site, turn, f.army, army);
  const event2 = tactic ? {
    label: tactic.name,
    side: tactic.side,
    met: tactic.blocked,
    percent: tactic.blocked ? 0 : tactic.modifier,
    crew: troops[tactic.counter] + " " + tactic.count + "/" + tactic.total
  } : water;
  const { bonuses } = resolveRound(f.team, { turn, army, enemy, start: count$1(f.army), formation, siege: f.campaign, edge: false, countered: false }, /* @__PURE__ */ new Set(), f.pactGuard, [], false);
  const forms = [formation, enemyFormation];
  const multipliers = forms.map((form, side) => {
    const edge = f.formations[form].beats === forms[1 - side] ? formationEdge.power : 0;
    const ground = f.terrain.formations[form] || 0;
    const extra = (side ? f.enemyBonus : f.bonus) * 100;
    const order = (event2 == null ? void 0 : event2.side) === (side ? "enemy" : "ally") ? event2.percent : 0;
    const general = [["克阵", edge], [f.terrain.name, ground], ["军势", extra], [event2 == null ? void 0 : event2.label, order]];
    return Object.fromEntries(Object.keys(troops).map((k) => {
      const factors = [...general, [f.terrain.name + "·" + troops[k], f.terrain.units[k] || 0]];
      if (!side) factors.push(["攻城", k === "engineer" && f.campaign ? 55 : 0], ["专精及阵营", (bonuses[k] + bonuses.attack) * 100]);
      return [k, {
        power: factors.reduce((m, [, v]) => m * (1 + v / 100), 1),
        tags: factors.filter(([, v]) => v).map(([n, v]) => n + signed(Math.round(v)))
      }];
    }));
  });
  const wall = f.wall && (turn === 1 || !s.units[13].hp);
  const fort = f.wall ? (wall ? "城墙减伤20%" : "敌工兵破墙") + " · " : "";
  return {
    multipliers,
    guard: bonuses.guard,
    enemyFormation,
    event: event2,
    wall,
    label: fort + f.terrain.name + " · 敌" + f.formationNames[enemyFormation] + (event2 ? " · " + event2.label + (event2.met ? event2.percent ? "减至" + signed(event2.percent) : "已破" : event2.percent ? signed(event2.percent) : "") : "")
  };
}
function fieldHit(s, mods, a, t, tags) {
  const row = mods.multipliers[a.side][a.type];
  tags.push(...row.tags);
  const counter = s.field.counters[a.type] === t.type;
  if (counter) tags.push("兵种克制+20%");
  if (a.boost) tags.push("将领成长" + signed(Math.round(a.boost * 100)));
  if (a.side && mods.guard) tags.push("守护−" + Math.round(mods.guard * 100) + "%");
  return row.power * (counter ? 1.2 : 1) * (1 + (a.boost || 0));
}
const arts = {
  "zhao-yun": ["guard", 1.3, "lane", "charge"],
  "guan-yu": ["execute", 1.35, "hit", "blade"],
  "zhou-yu": ["burn", 1.1, "hit", "fire"],
  "zhang-liao": ["weak", 1.4, "hit", "charge"],
  "cao-cao": ["drain", 1.35, "hit", "fire"],
  "xu-huang": ["break", 1.25, "hit", "thrust"],
  "zhuge-liang": ["weak", 1.2, "hit", "ward"],
  "lu-su": ["supply", 1.05, "army", "ward"],
  "huang-gai": ["burn", 1.25, "hit", "fire"],
  "cao-hong": ["guard", 1.15, "rear", "ward"],
  "yu-jin": ["guard", 1.15, "front", "ward"],
  "liao-hua": ["rally", 1.15, "army", "charge"],
  "zhou-cang": ["weak", 1.3, "hit", "blade"],
  "taishi-ci": ["break", 1.4, "hit", "thrust"],
  "han-dang": ["drain", 1.2, "hit", "thrust"],
  "lu-bu": ["execute", 1.5, "hit", "charge"],
  "zhang-jiao": ["rally", 1.1, "army", "thunder"],
  "gao-shun": ["break", 1.35, "hit", "blade"],
  "zhang-liang": ["rally", 1.35, "lane", "charge"],
  "hou-cheng": ["drain", 1.45, "hit", "charge"]
};
const effects = {
  guard: ["护", "减伤 35%"],
  rally: ["奋", "伤害 +25%"],
  weak: ["疲", "伤害 −30%"],
  break: ["破", "受到伤害 +30%"],
  burn: ["燃", "本轮末灼烧（万人军制按目标初始兵力 15%，小队 2 人）"],
  execute: ["斩", "对半兵及以下额外增伤 50%"],
  drain: ["乱", "武将怒气 −45"],
  supply: ["援", "解除负面状态，其他武将怒气 +25"]
};
const scopeText = { lane: "我方同路", army: "我方全军", hit: "命中目标", front: "我方最前排", rear: "我方最后排" };
function artInfo(u) {
  const [kind, ratio, scope, sound] = arts[u.key];
  const lasting = ["guard", "rally", "weak", "break"].includes(kind);
  const text = (kind === "drain" ? "命中" : kind === "execute" ? "" : scopeText[scope]) + effects[kind][1] + (lasting ? "，至下轮末" : "");
  return { kind, ratio, scope, sound, text, power: Math.round(ratio * 100) + "%" };
}
const charged = (u) => !!(u == null ? void 0 : u.hp) && u.level >= 5 && u.rage === 100;
function teamBonds(d) {
  return historicalBonds(d.team.map((asset) => ({ asset }))).map(({ effect, name }) => ({
    ...effect,
    name,
    text: describeEffect(effect),
    active: ["attack", "guard"].includes(effect.stat) || d.army[effect.stat] > 0
  }));
}
function bondAt(s, u) {
  const b = s.bonds[u.force || u.side].find((b2) => b2.active && (!b2.turns || s.round <= b2.turns));
  return b && ["guard", "attack", u.type].includes(b.stat) ? b : null;
}
function changeRage(u, n) {
  if (!u.hp || !(u.level >= 5)) return 0;
  const before = u.rage;
  u.rage = Math.max(0, Math.min(100, before + n));
  return u.rage - before;
}
function nextTurn(s) {
  for (const v of s.units) {
    for (const [k, b] of Object.entries(v.status)) if (b.until < s.round) delete v.status[k];
    changeRage(v, 30);
    v.hitThisTurn = false;
  }
}
function afterArts(s, casts) {
  const specials = casts.filter((c) => c.ultimate);
  specials.sort((a, b) => Number(a.kind === "supply") - Number(b.kind === "supply"));
  for (const c of specials) {
    const u = s.units[c.id], { kind, scope } = artInfo(u);
    const allies = s.units.filter((v) => v.side === u.side && v.force === u.force && v.hp);
    const rows2 = allies.map((v) => Math.floor(v.slot / 3));
    const affected = scope === "hit" ? s.units.filter((v) => v.hp && v.side !== u.side && (v.force || 0) === (c.targetForce || 0) && c.zone.includes(v.slot)) : allies.filter((v) => scope === "army" || (scope === "lane" ? u.slot % 3 === v.slot % 3 : Math.floor(v.slot / 3) === (scope === "front" ? Math.min(...rows2) : Math.max(...rows2))));
    for (const v of affected) {
      if (kind === "execute") continue;
      if (kind === "supply") {
        const cleansed = ["burn", "weak", "break"].filter((k) => v.status[k]);
        for (const k of cleansed) delete v.status[k];
        const n = u === v ? 0 : changeRage(v, 25);
        if (cleansed.length || n) c.effects.push(v.name + (cleansed.length ? "净化" : "") + (n ? "怒+" + n : ""));
      } else if (kind === "drain") {
        const n = changeRage(v, -45);
        if (n) c.effects.push(v.name + "怒" + n);
      } else {
        v.status[kind] = { source: u.id, until: s.round + (kind === "burn" ? 0 : 1) };
        c.effects.push(v.name + "·" + effects[kind][0]);
      }
    }
  }
}
const gridVersion = "grid-2";
const Formation = /* @__PURE__ */ (() => {
  const depth = (p) => Math.floor(p / 3), lane = (p) => p % 3;
  const army = (s, side, force) => s.units.filter((u) => u.side === side && u.hp > 0 && (force == null || (u.force || 0) === force));
  const at = (s, side, p, force = 0) => army(s, side, force).find((u) => u.slot === p);
  const strength = (s, force) => army(s, 0, force).reduce((n, u) => n + u.hp, 0);
  function front(s) {
    var _a;
    if (s.flankRound) {
      const live = [3, 0, 2].filter((i) => strength(s, i));
      return (_a = live[(s.round - s.flankRound) % live.length]) != null ? _a : 0;
    }
    if (!s.joinedRound || !strength(s, 2)) return 0;
    return !strength(s, 0) || (s.round - s.joinedRound) % 2 === 0 ? 2 : 0;
  }
  const forces = (s) => s.flankRound ? [0, 2, 3] : s.joinedRound ? [0, 2] : [0];
  const moveFlag = (force) => force === 3 ? "flankMoved" : force ? "aidMoved" : "moved";
  const freeMove = (s, force) => s.round === (force === 3 ? s.flankRound : force ? s.joinedRound : 1);
  const total = (s, side) => army(s, side).reduce((n, u) => n + u.hp, 0);
  const valid = (slots) => Array.isArray(slots) && slots.length === 7 && new Set(slots).size === 7 && slots.every((p) => Number.isInteger(p) && p >= 0 && p < 9);
  function create(drafts, slots = drafts.map((d) => {
    var _a;
    return (_a = d.slots) != null ? _a : layouts[d.layout].slots;
  })) {
    if (drafts.length !== 2 || slots.length !== 2 || !slots.every(valid)) throw Error("阵位无效");
    return assemble(drafts.map(muster), drafts.map(teamBonds), slots);
  }
  function assemble(sides, bonds2, slots) {
    const units = sides.flatMap((d, side) => d.map((v, i) => {
      var _a;
      return {
        ...v,
        side,
        id: side * 7 + i,
        i,
        hp: v.max,
        slot: slots[side][i],
        kills: 0,
        status: {},
        rage: v.level >= 5 ? 40 + (((_a = v.relic) == null ? void 0 : _a.stat) === "rage" ? v.relic.value : 0) : 0,
        hitThisTurn: false
      };
    }));
    return { version: gridVersion, round: 1, over: false, moved: false, rest: [null, null], bonds: bonds2, units };
  }
  function move(s, from, to, side = 0, force = 0) {
    const u = at(s, side, from, force), flag = moveFlag(force);
    if (!u || s.over || from === to || !Number.isInteger(to) || to < 0 || to > 8 || !freeMove(s, force) && (side || s[flag])) return false;
    const v = s.units.find((t) => t.side === side && (t.force || 0) === force && t.slot === to);
    if (v) v.slot = from;
    u.slot = to;
    if (!freeMove(s, force)) s[flag] = true;
    return true;
  }
  function available(s, side, force = 0) {
    const live = army(s, side, force).filter((u) => u.i < 3);
    const ready = live.filter((u) => u.i !== s.rest[force || side]);
    return ready.length ? ready : live;
  }
  function range(s, u, aim) {
    const group = army(s, 1 - u.side, u.side ? front(s) : 0);
    if (!group.length) return [];
    if (u.shape === 0) return [0, 3, 6].map((p) => p + lane(u.slot));
    if (u.shape === 1) {
      const row = Math.min(...group.map((t) => depth(t.slot)));
      return [0, 1, 2].map((k) => 3 * row + k);
    }
    if (u.shape === 2) {
      const corner = Math.min(1, depth(aim)) * 3 + Math.min(1, lane(aim));
      return [corner, corner + 1, corner + 3, corner + 4];
    }
    const weight = (t) => u.i === 5 ? t.hp : Math.abs(lane(t.slot) - lane(u.slot)) * 5 + (u.i === 4 ? -1 : 1) * depth(t.slot);
    return [group.sort((a, b) => weight(a) - weight(b))[0].slot];
  }
  const skill = (u) => u.i < 3 ? u.skill : ["架矛突刺", "轻骑绕后", "瞄准残兵", "破垒"][u.i - 3];
  const targets2 = (s, u, aim) => range(s, u, aim).map((p) => at(s, 1 - u.side, p, u.side ? front(s) : 0)).filter(Boolean);
  const bestAim = (s, u) => [0, 1, 3, 4].sort((a, b) => targets2(s, u, b).length - targets2(s, u, a).length)[0];
  function order(s, side, force = 0) {
    var _a;
    const ready = available(s, side, force);
    const plan2 = side && riverPlans[(_a = s.field) == null ? void 0 : _a.site.weekly];
    if (plan2) return riverOrder(plan2, ready, (u, aim) => targets2(s, u, aim));
    const options = ready.map((u) => {
      const aim = u.shape === 2 ? bestAim(s, u) : 0;
      return { id: u.id, aim, ultimate: charged(u), count: targets2(s, u, aim).length };
    }).filter((o) => o.count);
    const score = (o) => {
      const u = s.units[o.id];
      const scale = o.ultimate ? artInfo(u).ratio : 1;
      return targets2(s, u, o.aim).reduce((sum2, t) => sum2 + Math.min(t.hp, power(u) * scale * bonus(u, t, o.count)), o.ultimate ? 3 : 0);
    };
    return options.sort((a, b) => score(b) - score(a))[0] || { id: null, aim: 0 };
  }
  function autoOrder(s, canMove, force = 0) {
    const plan2 = order(s, 0, force);
    if (plan2.id !== null || !canMove) return plan2;
    const v = available(s, 0, force)[0];
    if (!v) return plan2;
    const count2 = (k) => army(s, 1).filter((t) => lane(t.slot) === k).length;
    const best = [0, 1, 2].sort((a, b) => count2(b) - count2(a))[0];
    move(s, v.slot, depth(v.slot) * 3 + best, 0, force);
    return order(s, 0, force);
  }
  function power(u) {
    const rate = u.i < 3 ? [0.32, 0.28, 0.24][u.shape] : [0.22, 0.32, 0.29, 0.2][u.i - 3];
    return rate * (0.4 * u.max + 0.6 * u.hp) * (u.affinity === u.type ? 1.15 : 1);
  }
  function bonus(u, t, size) {
    if (u.i >= 3 || u.level < 3) return 1;
    const boosted = {
      back: depth(t.slot) === 2,
      full: t.hp === t.max,
      crowd: size >= 3,
      leader: t.i < 3,
      wall: ["spear", "engineer"].includes(t.type),
      horse: t.type === "horse",
      wounded: t.hp < t.max
    };
    return boosted[u.bonus] ? 1.25 : 1;
  }
  function play(original, choice) {
    const s = structuredClone(original);
    if (s.over || !choice || !(choice.id === null || Number.isInteger(choice.id))) return [];
    function legal(o, force) {
      if (!o || o.ultimate !== void 0 && typeof o.ultimate !== "boolean") return false;
      if (o.id === null) return !o.ultimate && order(s, 0, force).id === null;
      const u = s.units[o.id];
      return Number.isInteger(o.id) && available(s, 0, force).includes(u) && (!o.ultimate || charged(u)) && Number.isInteger(o.aim) && o.aim >= 0 && o.aim <= 8 && targets2(s, u, o.aim).length > 0;
    }
    if (!legal(choice, 0) || (s.joinedRound ? !legal(choice.aid, 2) : choice.aid !== void 0)) return [];
    if (s.flankRound ? !legal(choice.flank, 3) : choice.flank !== void 0) return [];
    const orders = [choice, order(s, 1)];
    if (s.joinedRound) orders.push(choice.aid);
    if (s.flankRound) orders.push(choice.flank);
    const events2 = [];
    const mods = s.field ? fieldRound(s) : null;
    const relief2 = s.joinedRound ? fieldRound(s, 2) : null;
    const flank = s.flankRound ? fieldRound(s, 3) : null;
    function record(title, fx = [], casts = []) {
      events2.push({ title, round: s.round, fx, casts, snap: structuredClone(s), ...mods && title === "列阵" ? { field: mods.label, ...flank ? { flankField: flank.label, flankEvent: flank.event } : {}, ...relief2 ? { aidField: relief2.label, aidEvent: relief2.event } : {}, event: mods.event, enemyFormation: mods.enemyFormation } : {} });
    }
    record("列阵");
    s.rest = orders.map((o) => {
      var _a, _b;
      return (_b = (_a = s.units[o.id]) == null ? void 0 : _a.i) != null ? _b : null;
    });
    function damage(strikes) {
      return strikes.map(({ a: a2, t, n, reason, unmitigated }) => {
        const v = s.units[t], carry = v.fraction || 0;
        const rounded = (x) => Math.min(v.hp, Math.max(mods ? 0 : 1, Math.round(x + carry)));
        const loss2 = rounded(n), saved = rounded(unmitigated) - loss2;
        if (mods) v.fraction = carry + n - loss2;
        v.hp -= loss2;
        s.units[a2].kills += loss2;
        if (loss2 && !v.hitThisTurn) {
          changeRage(v, 10);
          v.hitThisTurn = true;
        }
        if (!v.hp) {
          v.status = {};
          v.rage = 0;
        }
        return { a: a2, t, loss: loss2, reason, saved };
      }).filter((f) => f.loss);
    }
    function wave(title, commands) {
      var _a;
      const strikes = [], casts = [];
      for (const { id, aim, ultimate = false } of commands) {
        const u = s.units[id];
        if (!(u == null ? void 0 : u.hp)) continue;
        const other = 1 - u.side, zone = range(s, u, aim);
        const add = (a2, t, n, note, reduction = 1) => {
          const tags = note ? [note] : [];
          if (mods) {
            const force = a2.force || t.force;
            const factors = force === 3 ? flank : force ? relief2 : mods;
            n *= fieldHit(s, factors, a2, t, tags);
            if (a2.side) {
              reduction *= 1 - factors.guard;
              if (factors.wall) {
                reduction *= 0.8;
                tags.push("城墙减伤20%");
              }
            }
          }
          const relic2 = a2.relic, armor = t.relic;
          if (relic2 && (relic2.stat === "attack" || relic2.stat === "opening" && s.round === 1 || relic2.stat === "finisher" && t.hp * 2 <= t.max || relic2.stat === "ultimate" && ultimate && a2.id === id)) {
            n *= 1 + relic2.value / 100;
            tags.push(relic2.name + "+" + relic2.value + "%");
          }
          if ((armor == null ? void 0 : armor.stat) === "guard") {
            reduction *= 1 - armor.value / 100;
            tags.push(armor.name + "−" + armor.value + "%");
          }
          const attack = bondAt(s, a2), defense = bondAt(s, t);
          if (attack && attack.stat !== "guard") {
            n *= 1 + attack.percent / 100;
            tags.push(attack.name);
          }
          if ((defense == null ? void 0 : defense.stat) === "guard") {
            reduction *= 1 - defense.percent / 100;
            tags.push(defense.name);
          }
          if (a2.status.rally) {
            n *= 1.25;
            tags.push("奋战");
          }
          if (a2.status.weak) {
            n *= 0.7;
            tags.push("疲弱");
          }
          if (t.status.break) {
            n *= 1.3;
            tags.push("破防");
          }
          if (t.status.guard) {
            reduction *= 0.65;
            tags.push("护阵");
          }
          strikes.push({ a: a2.id, t: t.id, n: n * reduction, reason: tags.join("·"), unmitigated: n });
        };
        const victims = targets2(s, u, aim);
        if (!victims.length) continue;
        const art = ultimate ? artInfo(u) : null;
        const rageChange = changeRage(u, ultimate ? -100 : 20);
        casts.push({ id, zone, ...s.joinedRound && u.side ? { targetForce: front(s) } : {}, ultimate, name: ultimate ? u.ultimate : skill(u), kind: art == null ? void 0 : art.kind, rageChange, effects: [] });
        for (let t of victims) {
          const mult = bonus(u, t, victims.length);
          let n = power(u) * mult, note = "";
          const mark = (label) => {
            note += (note ? "·" : "") + label;
          };
          if (u.affinity === u.type) mark("适兵+15%");
          if (mult > 1) mark(u.passive + "·" + bonusText[u.bonus] + "+25%");
          if (art) {
            n *= art.ratio;
            if (art.kind === "execute" && t.hp * 2 <= t.max) {
              n *= 1.5;
              mark("斩杀");
            }
          }
          let reduction = 1;
          if (u.i === 4) {
            const spear = army(s, other, t.force || 0).find((v) => v.i === 3 && lane(v.slot) === lane(t.slot) && v.slot <= t.slot);
            if (spear) {
              t = spear;
              reduction *= 0.48;
              mark("截骑");
              add(spear, u, power(spear) * 0.8, "架矛反击");
            }
          }
          const front2 = at(s, other, t.slot - 3, t.force);
          if (u.i === 6 && t.i === 6) {
            n *= 1.65;
            mark("破垒");
          }
          if (u.shape === 0 && depth(t.slot) > 0 && ((_a = at(s, other, lane(t.slot), t.force)) == null ? void 0 : _a.i) === 3) {
            reduction *= 0.5;
            mark("矛墙");
          }
          if ((front2 == null ? void 0 : front2.i) === 6) {
            reduction *= 0.55;
            mark("工兵掩护");
          }
          if (u.i === 5 && t.hp <= t.max / 2) {
            n *= 1.4;
            mark("追射");
          }
          add(u, t, n, note, reduction);
        }
      }
      const fx = damage(strikes);
      afterArts(s, casts);
      if (fx.length || mods && casts.length) record(title, fx, casts);
    }
    wave("战法", orders);
    for (const [title, ids] of [["弓骑突袭", [4, 5]], ["枪工推进", [3, 6]]]) {
      if (!total(s, 0) || !total(s, 1)) break;
      wave(title, ids.flatMap((i) => orders.map((_, side) => ({ id: i + side * 7 }))));
    }
    const fires = s.units.filter((t) => t.hp && t.status.burn).map((t) => {
      const a2 = t.status.burn.source;
      delete t.status.burn;
      const n = s.field && s.units.some((u) => u.command) ? Math.max(2, Math.round(t.max * 0.15)) : 2;
      return { a: a2, t: t.id, n, unmitigated: n, reason: "灼烧" };
    });
    if (fires.length && total(s, 0) && total(s, 1)) record("灼烧", damage(fires));
    const a = total(s, 0), b = total(s, 1);
    if (!a || !b || s.round >= 8) {
      s.over = a === b ? "平局" : a > b ? "胜利" : "败北";
      record("战局已定 · " + s.over);
    }
    return events2;
  }
  function next(events2) {
    const s = structuredClone(events2.at(-1).snap);
    if (!s.over) {
      s.round++;
      s.moved = false;
      if (s.joinedRound) s.aidMoved = false;
      if (s.flankRound) s.flankMoved = false;
      nextTurn(s);
    }
    return s;
  }
  return { front, strength, forces, moveFlag, freeMove, layouts, create, assemble, move, army, at, total, available, depth, lane, range, skill, targets: targets2, bestAim, order, autoOrder, play, next };
})();
const regiments = { spear: ["枪卫", "列矛横扫", 1], horse: ["游骑", "疾骑突入", 0], bow: ["弩手", "攒射", 2], engineer: ["垒卒", "开道", 1] };
const deployment = (id) => layouts[gridFormations.indexOf(id)].slots;
const gridDeadline = 3e5;
const returnTime = 3500;
function detach(army, team, strength) {
  const pool = { ...army }, size = Math.max(1, Math.round(count$1(pool) * 0.15));
  const leaders = [0, 1, 2].map((i) => {
    const body = strength ? Math.max(1, Math.round(strength[i].size * 0.45)) : size;
    const hero = team[i], profile = generals[hero == null ? void 0 : hero.asset];
    const type = profile && pool[profile.affinity] >= body ? profile.affinity : Object.keys(troops).sort((a, b) => pool[b] - pool[a])[0];
    const max = Math.min(body, pool[type], Math.max(1, count$1(pool) - (2 - i)));
    pool[type] -= max;
    if (hero) {
      const baseline = officers[hero.index].skills[0].amount;
      const mastery = (hero.skills[0].amount - baseline) / 100;
      return { ...profile, ...hero.relic ? { relic: hero.relic } : {}, level: hero.level, boost: (hero.attack || 0) + mastery, type, max };
    }
    const [name, skill, shape] = regiments[type];
    return { name: name + "甲乙丙"[i], skill, shape, key: type, type, max, npc: true, level: 1 };
  });
  if (strength) {
    const remainder = { ...pool };
    leaders.forEach((u, i) => {
      const share = strength[i], line = {};
      let need = share.size - u.max;
      for (const k of Object.keys(remainder)) {
        line[k] = Math.min(need, remainder[k]);
        remainder[k] -= line[k];
        need -= line[k];
      }
      u.command = { ...share, line };
    });
  }
  return [...leaders, ...Object.entries(troops).map(([key2, name]) => ({ key: key2, type: key2, name, max: pool[key2] }))];
}
function campaignGrid(b, targetId, target, formation, army, team, now, bonus, pact) {
  const enemyArmy = b.defendingArmy(target), foes = target.opposition || [];
  const bonds2 = (list, army2) => teamBonds({ team: list.map((h) => h.asset), army: army2 });
  const strength = team.length === 3 && count$1(army) >= 300 ? assigned(team, count$1(army)) : null;
  const opening = Formation.assemble(
    [detach(army, team, strength), detach(enemyArmy, foes)],
    [bonds2(team, army), bonds2(foes, enemyArmy)],
    [deployment(formation), deployment(target.formation)]
  );
  opening.field = fieldRules(b, target, team, army, formation, bonus, pact);
  const arrive = now + Math.round(target.march * (1 - ((pact == null ? void 0 : pact.travel) || 0)));
  return {
    targetId,
    formation,
    army: { ...army },
    count: count$1(army),
    player: count$1(army),
    playerUnits: { ...army },
    enemyArmy,
    enemy: count$1(enemyArmy),
    team,
    commander: team[0],
    pact,
    opponent: { name: target.enemy || target.name, formation: target.formation, troops: count$1(enemyArmy) },
    start: now,
    arrive,
    battleEnd: arrive + gridDeadline,
    end: arrive + gridDeadline + returnTime,
    grid: { opening, frames: [], reward: b.victoryLoot(target, pact) },
    rounds: [],
    loot: {}
  };
}
function attachRelief(grid, p) {
  const { team, army, formation, count: size, arrive } = p;
  const roster2 = detach(army, team, size >= 300 ? assigned(team, size) : null);
  const bonds2 = teamBonds({ team: team.map((h) => h.asset), army });
  const force = grid.relief ? 3 : 2;
  const units = Formation.assemble([roster2], [bonds2], [deployment(formation)]).units.map((u) => ({ ...u, id: u.id + 7 * force, force }));
  const field2 = { formation, army: { ...army }, team: team.map(({ asset, name, faction }) => ({ asset, name, faction, skills: [] })) };
  grid[force === 3 ? "flank" : "relief"] = { units, bonds: bonds2, field: field2, arrive };
}
function join(s, relief2, round, extra = false) {
  s[extra ? "flankRound" : "joinedRound"] = round;
  s[extra ? "flankField" : "aidField"] = { ...s.field, ...relief2.field };
  s.bonds = [...s.bonds, relief2.bonds];
  s.units = s.units.concat(structuredClone(relief2.units));
  return s;
}
function pack({ snap, ...frame }) {
  return { ...frame, ...snap.flankRound ? { flankRound: snap.flankRound } : {}, ...snap.joinedRound ? { joinedRound: snap.joinedRound } : {}, rest: snap.rest, over: snap.over, rows: snap.units.map((u) => [u.slot, u.hp, u.kills, u.rage, u.fraction || 0, u.status]) };
}
function unpack(grid, { rows: rows2, rest, over, joinedRound, flankRound, ...frame }) {
  const base = joinedRound ? join({ ...grid.opening }, grid.relief, joinedRound) : grid.opening;
  if (flankRound) join(base, grid.flank, flankRound, true);
  const units = base.units.map((u, i) => {
    const [slot, hp, kills, rage, fraction, status] = rows2[i];
    return { ...u, slot, hp, kills, rage, fraction, status };
  });
  return { ...frame, snap: { ...base, units, rest, over, round: frame.round } };
}
function reinforceState(s, grid, now) {
  if (s.over || !grid.relief || now < grid.relief.arrive) return false;
  const before = s.units.length;
  if (!s.joinedRound) {
    join(s, grid.relief, s.round);
    s.rest.push(null);
  }
  if (!s.flankRound && grid.flank && now >= grid.flank.arrive) {
    join(s, grid.flank, s.round, true);
    s.rest.push(null);
  }
  return before !== s.units.length;
}
function campaignState(grid, now = Date.now()) {
  const s = grid.frames.length ? Formation.next([unpack(grid, grid.frames.at(-1))]) : structuredClone(grid.opening);
  reinforceState(s, grid, now);
  return s;
}
function arrange(s, slots, force = 0) {
  if (!Array.isArray(slots) || slots.length !== 7 || new Set(slots).size !== 7 || !slots.every((k) => Number.isInteger(k) && k >= 0 && k < 9)) return false;
  const offset2 = force * 7;
  if (Formation.freeMove(s, force)) {
    slots.forEach((p, i) => s.units[offset2 + i].slot = p);
    return true;
  }
  const moved = Formation.army(s, 0, force).find((u) => slots[u.i] !== u.slot);
  if (moved && !Formation.move(s, moved.slot, slots[moved.i], 0, force)) return false;
  return slots.every((p, i) => s.units[offset2 + i].slot === p);
}
function resolveGrid(m, command2, now, timeout = false) {
  var _a, _b, _c, _d, _e;
  if (!(m == null ? void 0 : m.grid) || m.outcome || now < m.arrive || !timeout && now >= m.battleEnd) return false;
  let state = campaignState(m.grid, now);
  if (!timeout) {
    if ((command2 == null ? void 0 : command2.start) !== m.start || command2.round !== state.round) return false;
    if (command2.finish !== true) {
      if (!arrange(state, command2.slots)) return false;
      if (state.joinedRound ? !arrange(state, (_a = command2.aid) == null ? void 0 : _a.slots, 2) : command2.aid !== void 0) return false;
      if (state.flankRound ? !arrange(state, (_b = command2.flank) == null ? void 0 : _b.slots, 3) : command2.flank !== void 0) return false;
    }
  }
  const finish = timeout || command2.finish === true;
  do {
    const order = finish ? Formation.autoOrder(state, true) : { id: command2.id, aim: command2.aim, ultimate: command2.ultimate };
    if (state.joinedRound) order.aid = finish ? Formation.autoOrder(state, true, 2) : command2.aid;
    if (state.flankRound) order.flank = finish ? Formation.autoOrder(state, true, 3) : command2.flank;
    const frames = Formation.play(state, order);
    if (!frames.length) return false;
    const initial = frames[0];
    state = Formation.next(frames);
    const player = Formation.strength(state, 0), enemy = Formation.total(state, 1);
    const kills = (force) => state.units.slice(force * 7, force * 7 + 7).reduce((n, u) => n + u.kills, 0);
    const support = {};
    for (const force of Formation.forces(state)) {
      if (!force) continue;
      const key2 = force === 2 ? "aid" : "flank", p = m[key2];
      p.joinedRound = force === 2 ? state.joinedRound : state.flankRound;
      const previous = (_c = p.player) != null ? _c : p.count, score = kills(force);
      p.player = Formation.strength(state, force);
      p.playerUnits = fieldArmy(state, 0, force);
      support[key2] = {
        player: p.player,
        playersLost: previous - p.player,
        playerUnits: p.playerUnits,
        enemiesLost: score - (p.kills || 0),
        field: initial[key2 + "Field"],
        water: initial[key2 + "Event"]
      };
      p.kills = score;
    }
    if (state.joinedRound || m.defense) m.kills = kills(0);
    const effects2 = frames.flatMap((f) => f.casts.filter((c) => state.units[c.id].i < 3).map((c) => {
      const u = state.units[c.id];
      return { side: u.side ? "enemy" : "ally", name: c.name, caster: u.name, asset: u.key };
    }));
    m.rounds.push({
      player,
      enemy,
      ...support,
      playersLost: m.player - player,
      enemiesLost: m.enemy - enemy,
      playerUnits: fieldArmy(state, 0),
      enemyUnits: fieldArmy(state, 1),
      effects: effects2,
      water: initial.event,
      enemyFormation: initial.enemyFormation,
      field: initial.field
    });
    m.grid.frames.push(...frames.map(pack));
    m.player = player;
    m.enemy = enemy;
    m.playerUnits = fieldArmy(state, 0);
  } while (finish && !state.over);
  if (state.over) {
    m.outcome = state.over === "胜利" ? "win" : state.over === "败北" ? "loss" : "draw";
    if (m.outcome === "win") m.loot = { ...m.grid.reward };
    m.battleEnd = timeout ? m.battleEnd : now;
    m.end = m.battleEnd + (m.player || ((_d = m.aid) == null ? void 0 : _d.player) || ((_e = m.flank) == null ? void 0 : _e.player) ? returnTime : 0);
    if (timeout) m.grid.timeout = true;
  }
  return true;
}
const warning = 6e4, interval = 15 * 6e4;
const raids = {
  food: { enemy: "劫粮轻骑", formation: "wedge", weights: [2, 5, 2, 1], hint: "前排布矛，拦截绕后轻骑" },
  wood: { enemy: "穿林弩营", formation: "crane", weights: [2, 1, 2, 5], hint: "骑兵绕后，压制弩手" },
  stone: { enemy: "破垒重营", formation: "square", weights: [3, 1, 4, 2], hint: "弓兵克工兵，优先保住城墙" }
};
function cityDefense(g, battle, attacks, stationed, guardRate, complete) {
  const s = g.state;
  function threat(id) {
    const b = battle(), site = b.targets[id], raid = raids[site.land] || raids.food;
    const troops2 = site.troops + 700;
    const weights = Object.fromEntries(b.unitIds.map((k, i) => [k, raid.weights[i]]));
    return {
      ...site,
      enemy: raid.enemy,
      formation: raid.formation,
      hint: raid.hint,
      troops: troops2,
      defenders: b.apportion(weights, troops2),
      loot: { [site.land]: Math.round(site.yield * 3) }
    };
  }
  const occupied = (id) => attacks().some((m) => m.targetId === id);
  const first = (id) => stationed(id).sort((a, b) => a.arrive - b.arrive || a.serial - b.serial)[0];
  const readyAt = (id) => {
    var _a;
    return ((_a = s.watchUntil) == null ? void 0 : _a[id]) || 0;
  };
  function schedule(p, now) {
    const lead = first(p.targetId);
    p.raidAt = (lead == null ? void 0 : lead.raidAt) || Math.max(p.arrive, now, readyAt(p.targetId)) + warning;
  }
  function canMeet(p, now) {
    return !p.recall && p.arrive <= now && readyAt(p.targetId) <= now && !occupied(p.targetId) && first(p.targetId) === p;
  }
  function pending(now) {
    return s.posts.some((p) => !p.recall && (!p.raidAt || p.raidAt <= now && canMeet(p, now)));
  }
  function open(p, when) {
    const id = p.targetId, b = battle(), raid = threat(id);
    const keys2 = new Set([...attacks(), ...s.reports].map((m2) => m2.start));
    let start = when;
    while (keys2.has(start)) start--;
    const m = campaignGrid(b, id, { ...raid, march: 0 }, p.formation, p.army, p.team, when, 0, null);
    m.start = start;
    m.slot = p.slot;
    m.postSerial = p.serial;
    m.strength = assigned(p.team, p.count);
    m.grid.opening.field.wall = true;
    m.defense = { hint: raid.hint, contact: when };
    m.supportPlan = {};
    const second = stationed(id).find((v) => v !== p);
    if (second) {
      m.aid = { ...second, kind: "aid", postSerial: second.serial };
      delete m.aid.percent;
      delete m.aid.raidAt;
      delete m.aid.ration;
      attachRelief(m.grid, m.aid);
    }
    s.posts = s.posts.filter((v) => v !== p && v !== second);
    if (s.mission) s.wings.push(m);
    else s.mission = m;
    s.log = raid.enemy + "来袭 · " + raid.name + "守城战已开启";
  }
  function defendPost(serial, now = g.clockNow()) {
    const p = s.posts.find((p2) => p2.serial === serial);
    if (!p || !canMeet(p, now)) return "";
    open(p, Math.floor(Math.min(now, p.raidAt || now)));
    return complete(s.log);
  }
  function advance2(now) {
    let changed = false;
    for (const p of s.posts) {
      if (p.recall) continue;
      if (!p.raidAt) {
        schedule(p, now);
        changed = true;
      }
      if (p.raidAt > now || !canMeet(p, now)) continue;
      open(p, Math.max(p.arrive, p.raidAt));
      changed = true;
    }
    return changed;
  }
  function restore(m, now) {
    var _a, _b;
    const id = m.targetId;
    if (!s.watchUntil) s.watchUntil = {};
    s.watchUntil[id] = Math.max(now, m.end) + interval;
    const won = m.outcome === "win";
    for (const r of [m, m.aid]) {
      if (!(r == null ? void 0 : r.postSerial)) continue;
      const count2 = (_a = r.player) != null ? _a : r.count;
      r.held = won && count2 >= battle().MIN_TROOPS;
      if (!r.held) continue;
      const team = r.team.map((h) => g.commandProfile(h.index));
      const post = {
        kind: "post",
        slot: r.slot,
        targetId: id,
        serial: ++s.fieldSerial,
        team,
        formation: r.formation,
        count: count2,
        army: { ...r.playerUnits || r.army },
        percent: guardRate(count2),
        start: m.end - 1,
        arrive: m.end
      };
      schedule(post, now);
      s.posts.push(post);
    }
    m.conquest = won ? m.held || ((_b = m.aid) == null ? void 0 : _b.held) ? "守城告捷 · 余部留守" : "守城告捷 · 驻军回城整补" : "守军撤退 · 保留领地";
    return m.conquest;
  }
  return { threat, canMeet, readyAt, schedule, pending, defendPost, advance: advance2, restore };
}
function fieldCommand(g, battle, complete) {
  const s = g.state;
  const attacks = () => [s.mission, ...s.wings].filter(Boolean);
  const posts = () => s.posts;
  const unitsOut = () => {
    var _a;
    return [
      ...attacks().flatMap((m) => [m, m.aid, m.flank].filter(Boolean)),
      ...posts(),
      ...Object.values(((_a = s.hunt) == null ? void 0 : _a.reservations) || {})
    ];
  };
  function available() {
    var _a, _b;
    const stock = { ...s.units };
    if (s.armyVersion === 2) for (const m of unitsOut()) {
      for (const k of battle().unitIds) stock[k] -= (_b = (_a = m.army) == null ? void 0 : _a[k]) != null ? _b : k === "spear" ? m.count : 0;
    }
    return stock;
  }
  function busy(ids) {
    var _a, _b;
    if (s.armyVersion !== 2) return "";
    if (((_a = s.hunt) == null ? void 0 : _a.active) && !((_b = s.hunt.reservations) == null ? void 0 : _b[s.hunt.active])) return "请等待旧版讨寇部队归营";
    const used = unitsOut().flatMap((m) => (m.team || [m.commander]).filter(Boolean).map((h) => h.index));
    const overlap = ids.filter((id) => used.includes(id));
    return overlap.length ? overlap.map((id) => g.heroes[id].name).join("、") + " 已在外领兵" : "";
  }
  const slotFor = (ids) => g.expeditionTeams().findIndex((t) => t && t.every((id, i) => ids[i] === id));
  const freeSlot = () => g.expeditionTeams().findIndex((t) => t && !busy(t));
  function remember(slot, formation, army) {
    if (slot >= 0 && s.armyVersion === 2) s.loadouts[slot] = { formation, army: { ...army } };
  }
  function check(ids, army, formation) {
    const b = battle();
    if (!Array.isArray(ids) || ids.length !== 3 || slotFor(ids) < 0) return "请保存三人出征队";
    if (!Object.hasOwn(b.formations, formation) || !army || Object.keys(army).length !== 4 || b.unitIds.some((k) => !Number.isSafeInteger(army[k]) || army[k] < 0)) return "请检查编制";
    if (unitsOut().length >= 5) return "最多同时调动五队";
    const reason = busy(ids);
    if (reason) return reason;
    const stock = available(), count2 = b.total(army);
    if (count2 < b.MIN_TROOPS || count2 > g.commandLimit(ids)) return "请检查最低兵数和统兵上限";
    if (b.unitIds.some((k) => army[k] > stock[k])) return "城内可调动兵力不足";
    return "";
  }
  function saveLoadout(slot, formation, army) {
    if (s.armyVersion !== 2 || !Number.isInteger(slot)) return "";
    const reason = check(g.expeditionTeams()[slot], army, formation);
    if (reason) return reason;
    remember(slot, formation, army);
    return complete("队伍 " + (slot + 1) + " 的阵型和兵数已保存");
  }
  const localPosts = (id, now) => posts().filter((p) => {
    var _a;
    return !p.recall && p.arrive <= now && battle().targets[p.targetId].region === ((_a = battle().targets[id]) == null ? void 0 : _a.region);
  });
  const guardRate = (n) => Math.min(10, 4 + Math.floor(n / 500));
  function coverage(id, now = g.clockNow()) {
    const guards = localPosts(id, now);
    return { percent: Math.min(20, guards.reduce((n, p) => n + guardRate(p.count), 0)), slots: guards.map((p) => p.slot) };
  }
  const ground = (id) => {
    var _a;
    return Object.hasOwn(s.territory, id) && !!((_a = battle().targets[id]) == null ? void 0 : _a.yield) && !battle().targets[id].archived;
  };
  const stationed = (id) => posts().filter((p) => p.targetId === id && !p.recall);
  const defense = cityDefense(g, battle, attacks, stationed, guardRate, complete);
  const canAid = (m, now) => !!(m && m.supportPlan && (!m.aid || m.defense && !m.flank && now >= m.aid.arrive) && (m.grid ? !m.outcome && now + Math.ceil(battle().targets[m.targetId].march * 0.65) < m.battleEnd : now < m.arrive));
  function issueField(kind, id, slot, formation, army, reference, now = g.clockNow()) {
    const b = battle(), target = b.targets[id];
    if (!b.large || !Object.hasOwn(b.targets, id) || !Number.isInteger(slot) || !["post", "aid"].includes(kind)) return "";
    const ids = g.expeditionTeams()[slot], reason = check(ids, army, formation);
    if (reason) return reason;
    now = Math.floor(now);
    const parent = attacks().find((m) => m.targetId === id && m.start === reference);
    if (kind === "post") {
      if (!ground(id)) return "只能驻防已占领的资源地";
      if (attacks().some((m) => m.defense && m.targetId === id)) return "守城交战中，请改派增援";
      if (stationed(id).length >= 2) return "该地已有两支守备队";
    } else if (!canAid(parent, now)) return "会师窗口已关闭，请查看战况";
    const count2 = b.total(army), ration = marchFood(count2, target);
    if (s.wallet.food < ration) return "增调行粮不足";
    const travel = Math.ceil(target.march * (kind === "aid" ? 0.65 : 1));
    const p = {
      kind,
      slot,
      targetId: id,
      team: ids.map(g.commandProfile),
      formation,
      army: { ...army },
      count: count2,
      ration,
      start: now,
      arrive: now + travel,
      serial: ++s.fieldSerial
    };
    if (kind === "post") {
      p.percent = guardRate(count2);
      defense.schedule(p, now);
      s.posts.push(p);
    } else {
      const m = parent, plan2 = m.supportPlan;
      if (!m.grid) {
        const next = campaignGrid(b, id, plan2.target, m.formation, m.army, m.team, m.start, plan2.bonus, m.pact);
        for (const k of Object.keys(m)) if (!["slot", "guards", "ration", "strength", "crossing", "order"].includes(k)) delete m[k];
        Object.assign(m, next);
      }
      attachRelief(m.grid, p);
      if (m.aid) m.flank = p;
      else m.aid = p;
      if (!m.defense || m.flank) delete m.supportPlan;
    }
    s.wallet.food -= ration;
    remember(slot, formation, army);
    return complete("队伍 " + (slot + 1) + (kind === "post" ? " 驻防" : " 增援") + target.name + " · 行粮 −" + ration);
  }
  function recallPost(serial, now = g.clockNow()) {
    const p = posts().find((p2) => p2.serial === serial);
    if (!p || p.recall) return "";
    p.recall = Math.floor(now);
    p.fraction = Math.max(0, Math.min(1, (p.recall - p.start) / (p.arrive - p.start)));
    p.end = p.recall + Math.max(1e3, Math.round(3500 * p.fraction));
    return complete("队伍 " + (p.slot + 1) + " 已撤防，正在归营");
  }
  function releasePosts(now) {
    const before = s.posts.length;
    s.posts = s.posts.filter((p) => !p.end || p.end > now);
    return before - s.posts.length;
  }
  function orderBlock(id, ids, army) {
    var _a;
    if (s.armyVersion !== 2) return s.mission || ((_a = s.hunt) == null ? void 0 : _a.active) ? "已有部队在外" : "";
    if (attacks().some((m) => m.targetId === id)) return "已有部队进攻该目标，可选择增援";
    if (unitsOut().length && (slotFor(ids) < 0 || unitsOut().length >= 5)) return "同时出征请选用空闲的三人编队";
    const stock = available();
    return busy(ids) || (battle().unitIds.some((k) => army[k] > stock[k]) ? "兵力已被其他队伍占用" : "");
  }
  function register(m, ids, target, bonus, guards, convoy) {
    if (s.armyVersion !== 2) return;
    m.slot = slotFor(ids);
    remember(m.slot, m.formation, m.army);
    if (guards.percent) m.guards = guards;
    if (m.slot >= 0 && !convoy && acceptsGrid(target)) {
      m.supportPlan = m.grid ? {} : { bonus, target: { ...target } };
    }
  }
  return {
    defense,
    defendPost: defense.defendPost,
    attacks,
    unitsOut,
    available,
    busy,
    slotFor,
    freeSlot,
    remember,
    check,
    saveLoadout,
    coverage,
    ground,
    stationed,
    canAid,
    issueField,
    recallPost,
    releasePosts,
    orderBlock,
    register
  };
}
const keys = ["spear", "horse", "engineer", "bow"];
const roster = (values) => Object.fromEntries(keys.map((k, i) => [k, values[i]]));
const guest = (id, level = 1) => officerProfile(id, { level, stars: 1, skill: 1, weapon: 0 });
const officer = (asset) => officers.findIndex((h) => h.asset === asset);
function journeyRoster(g) {
  const ids = g.orderedOfficers();
  for (const asset of ["liao-hua", "zhou-cang", "han-dang"]) {
    if (ids.length >= 3) break;
    const id = officer(asset);
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}
function journeyLimit(g, c, team) {
  return Math.min(c.limit, g.commandLimit(team));
}
function challenge(g, b, id, formation, army, team, now) {
  var _a, _b, _c;
  const s = g.state, c = chapterById(id), rosterIds = journeyRoster(g);
  if (((_a = s.journey) == null ? void 0 : _a.active) || !c || !unlocked(s, c) || !gridFormations.includes(formation) || !Array.isArray(team) || team.length !== 3 || new Set(team).size !== 3 || !team.every((x) => rosterIds.includes(x)) || !army || Object.keys(army).length !== 4 || !keys.every((k) => Number.isInteger(army[k]) && army[k] >= 0) || b.total(army) !== journeyLimit(g, c, team)) return "";
  const heroes = team.map((i) => g.commandProfile(i) || { ...guest(i), guest: true });
  const rule = seals[c.seal];
  const target = {
    id,
    name: c.name,
    enemy: c.enemy,
    region: c.region,
    formation: c.formation,
    battlefield: c.battlefield,
    enemyBonus: (c.power || 0) / 100,
    seal: c.seal,
    defenders: roster(c.soldiers),
    march: 0,
    loot: {},
    opposition: (_b = c.foes) == null ? void 0 : _b.map((asset) => guest(officer(asset), c.level)),
    scouting: rule ? rule.name + " · " + rule.goal + "，否则第二轮守军增伤 " + rule.percent + "%。" : c.hint
  };
  const m = campaignGrid(b, id, target, formation, army, heroes, now, 0, null);
  const run = (_c = s.journey) != null ? _c : s.journey = { won: {}, wear: {}, serial: 0, reports: {} };
  m.journey = { serial: ++run.serial, chapter: id, art: c.art };
  m.practice = target;
  m.end = m.battleEnd = Number.MAX_SAFE_INTEGER;
  run.active = m;
  return c.name + " · 已列阵";
}
function orderJourney(g, cmd, now) {
  var _a;
  const s = g.state, run = s.journey, m = run == null ? void 0 : run.active;
  if (!m || (cmd == null ? void 0 : cmd.serial) !== m.journey.serial || !resolveGrid(m, cmd, now)) return "";
  if (!m.outcome) return "第 " + m.rounds.length + " 回合已保存";
  const c = chapterById(m.targetId), victory2 = m.outcome === "win", first = victory2 && !cleared(s, c.id);
  const loss2 = m.count - m.player;
  if (victory2) run.won[c.id] = Math.min(loss2, (_a = run.won[c.id]) != null ? _a : Infinity);
  m.journey.first = first;
  m.end = now;
  m.awards = [];
  if (first) {
    m.journey.loot = { ...c.loot };
    m.loot = { elite: c.floor && c.floor % 3 === 0 ? 2 : 1 };
    s.wallet.elite += m.loot.elite;
    for (const h of m.team.filter((h2) => !h2.guest)) {
      const p = g.heroRecord(h.index), xp = c.floor ? 25 + c.floor * 5 : 20;
      p.xp += xp;
      s.heroProgress[h.index] = p;
      m.awards.push({ name: h.name, index: h.index, xp });
    }
  }
  run.reports[c.id] = m;
  delete run.active;
  return c.name + " · " + (first ? "首胜，获得" + c.loot.name : victory2 ? "再战获胜" : "可调整编队再战");
}
function equipRelic(g, hero, id) {
  const s = g.state, run = s.journey;
  if (!run || !Number.isInteger(hero) || !s.owned.includes(hero)) return "";
  if (id === null) {
    if (!run.wear[hero]) return "";
    delete run.wear[hero];
    return g.heroes[hero].name + "已卸下宝物";
  }
  const c = chapterById(id);
  if (!c || !cleared(s, id)) return "";
  for (const [owner, key2] of Object.entries(run.wear)) if (key2 === id) delete run.wear[owner];
  run.wear[hero] = id;
  return g.heroes[hero].name + "已佩戴" + c.loot.name;
}
const stages = [
  {
    id: "weekly-fire",
    name: "火船迫岸",
    enemy: "横江火船队",
    formation: "crane",
    defenders: { spear: 8, horse: 4, engineer: 14, bow: 10 },
    hint: "第二回合火船撞阵。出发时带足 16 弓兵可截火，锋矢阵可克守军雁行阵。"
  },
  {
    id: "weekly-cables",
    name: "断缆夺津",
    enemy: "江口铁索营",
    formation: "square",
    defenders: { spear: 16, horse: 4, engineer: 13, bow: 7 },
    hint: "第二回合开头，仍有 8 工兵和 8 长矛兵才可断缆。给两个兵种都留出伤亡余量，雁行阵可克守军方圆阵。"
  },
  {
    id: "weekly-landing",
    name: "芦湾抢滩",
    enemy: "芦湾突骑",
    formation: "wedge",
    defenders: { spear: 8, horse: 22, engineer: 4, bow: 10 },
    hint: "夺滩时前两回合均受突骑冲击。用方圆阵，并让每回合开头仍有 12 长矛兵，配护军类武将再减伤。"
  }
];
const weeklyTroops = 48;
const dayMs = 864e5;
function weeklyStart(now) {
  const localDay = Math.floor((now + 8 * 36e5) / dayMs);
  return (localDay - (localDay + 3) % 7) * dayMs - 8 * 36e5;
}
function weeklyState(state, now) {
  var _a, _b;
  const start = weeklyStart(now);
  const run = ((_a = state.eastWeekly) == null ? void 0 : _a.start) === start ? state.eastWeekly : { start, stages: {} };
  let next = 0;
  const available = Boolean((_b = state.campaign) == null ? void 0 : _b.hefei);
  const entries = stages.map((stage) => {
    const record = run.stages[stage.id];
    const open = available && next === 0;
    if (!(record == null ? void 0 : record.won)) next++;
    return { ...stage, record, open };
  });
  return { ...run, ends: start + 7 * dayMs, available, entries, cleared: entries.filter((s) => {
    var _a2;
    return (_a2 = s.record) == null ? void 0 : _a2.won;
  }).length };
}
const loss = (r) => r.count - r.player;
function dice(seed) {
  return () => {
    seed = seed * 1664525 + 1013904223 >>> 0;
    return seed / 4294967296;
  };
}
function fight(b, stage, start, army, formation, officers2) {
  const seed = Math.floor(start / dayMs) * 101 + stages.findIndex((row) => row.id === stage.id) * 37 + 581;
  const target = {
    id: stage.id,
    name: stage.name,
    enemy: stage.enemy,
    formation: stage.formation,
    region: "east",
    march: 0,
    weekly: stage.id,
    defenders: stage.defenders,
    troops: b.total(stage.defenders),
    loot: {},
    practice: true
  };
  const report2 = b.create(weeklyTroops, formation, stage.id, start, dice(seed), 0, army, officers2, null, target);
  return { ...report2, practice: { ...target, kind: "江东周战役" }, weekly: stage.id };
}
function* advice(g, b, stage, start, report2, simulate) {
  const { army, formation, team } = report2;
  const options = { 武将: [], 兵种: [], 阵型: [] };
  for (const id of g.state.owned) {
    if (team.some((h2) => h2.index === id)) continue;
    const h = g.commandProfile(id);
    for (let seat = 0; seat <= Math.min(team.length, 2); seat++) {
      const changed = team.slice();
      const prior = changed[seat];
      changed[seat] = h;
      if (g.commandLimit(changed.map((row) => row.index)) < weeklyTroops) continue;
      options.武将.push({ army, formation, team: changed, label: prior ? prior.name + "换为" + h.name : "增派" + h.name });
    }
  }
  for (const from of b.unitIds) for (const to of b.unitIds) {
    if (from === to || !army[from]) continue;
    for (const n of /* @__PURE__ */ new Set([Math.min(8, army[from]), Math.min(16, army[from])])) {
      options.兵种.push({
        army: { ...army, [from]: army[from] - n, [to]: army[to] + n },
        formation,
        team,
        label: "将 " + n + " 名" + b.unitTypes[from].name + "换为" + b.unitTypes[to].name
      });
    }
  }
  for (const form of Object.keys(b.formations)) if (form !== formation) options.阵型.push({ army, formation: form, team, label: "改用" + b.formations[form].name });
  const rank = { loss: 0, draw: 1, win: 2 };
  for (const [kind, candidates] of Object.entries(options)) {
    let best = null;
    for (const option of candidates) {
      const trial = fight(b, stage, start, option.army, option.formation, option.team);
      const saved = loss(report2) - loss(trial);
      if (saved > 0 && rank[trial.outcome] >= rank[report2.outcome] && (!best || saved > best.saved)) {
        const change = trial.rounds.find((r) => {
          var _a, _b, _c;
          return ((_a = r.water) == null ? void 0 : _a.met) && !((_c = (_b = report2.rounds[trial.rounds.indexOf(r)]) == null ? void 0 : _b.water) == null ? void 0 : _c.met);
        });
        const cast = trial.rounds.flatMap((r) => r.effects).find((e) => option.label.includes(e.caster) && e.side !== "enemy");
        best = {
          kind,
          label: option.label,
          saved,
          outcome: trial.outcome,
          army: option.army,
          formation: option.formation,
          team: option.team.map((h) => h.index),
          evidence: change ? "成功反制「" + change.water.label + "」" : cast ? "实战施放「" + cast.name + "」" : null
        };
      }
    }
    yield best || { kind, label: candidates.length ? "本次试算未找到更低战损" : "当前没有可替换选项" };
  }
}
function runWeekly(g, b, id, formation, army, team, now, grid = false) {
  const week = weeklyState(g.state, now), stage = week.entries.find((s) => s.id === id);
  if (week.battle || !(stage == null ? void 0 : stage.open) || !Object.hasOwn(b.formations, formation) || !Array.isArray(team) || team.length < (grid ? 3 : 1) || team.length > 3 || new Set(team).size !== team.length || team.some((h) => !g.state.owned.includes(h)) || g.commandLimit(team) < weeklyTroops || !army || Object.keys(army).length !== b.unitIds.length || !b.unitIds.every((k) => Number.isInteger(army[k]) && army[k] >= 0) || b.total(army) !== weeklyTroops) return null;
  if (grid) {
    const battle = beginGrid(b, stage, army, formation, team.map(g.commandProfile), now);
    battle.battleEnd = week.ends;
    battle.end = week.ends;
    g.state.eastWeekly = { start: week.start, stages: week.stages, battle };
    return { battle };
  }
  const report2 = fight(b, stage, week.start, army, formation, team.map(g.commandProfile));
  report2.advice = Array.from(advice(g, b, stage, week.start, report2));
  return archive(g, week, stage, report2);
}
function archive(g, week, stage, report2) {
  var _a, _b;
  const id = stage.id;
  const old = stage.record, firstWin = report2.outcome === "win" && !(old == null ? void 0 : old.won);
  const reward = firstWin ? { elite: week.cleared === 2 ? 3 : 1, wood: 60 } : {};
  report2.weeklyReward = reward;
  const record = {
    first: (old == null ? void 0 : old.first) || report2,
    last: report2,
    won: !!(old == null ? void 0 : old.won) || firstWin,
    attempts: ((old == null ? void 0 : old.attempts) || 0) + 1,
    best: report2.outcome === "win" ? Math.min((_a = old == null ? void 0 : old.best) != null ? _a : weeklyTroops, loss(report2)) : (_b = old == null ? void 0 : old.best) != null ? _b : null
  };
  g.state.eastWeekly = { start: week.start, stages: { ...week.stages, [id]: record } };
  return { report: report2, reward };
}
function beginGrid(b, stage, army, formation, team, now) {
  const { id, name, enemy, formation: form, defenders, hint } = stage, plan2 = riverPlans[id];
  const target = { id, name, enemy, formation: form, region: "east", weekly: id, defenders, march: 0, loot: {}, enemyBonus: plan2.power / 100, scouting: hint + plan2.hint + "守军基础增伤 " + plan2.power + "%。" };
  const battle = campaignGrid(b, id, target, formation, army, team, now, 0, null);
  battle.weekly = id;
  battle.practice = target;
  const guards = battle.grid.opening.units.slice(7, 10);
  for (const u of guards) {
    u.shape = plan2.shape;
    u.skill = plan2.skill;
  }
  if (plan2.shape === 0) guards[2].slot = 5;
  return battle;
}
function orderWeekly(g, cmd, now) {
  const week = weeklyState(g.state, now), m = week.battle;
  if (!m || !resolveGrid(m, cmd, now)) return null;
  if (!m.outcome) return { battle: m };
  m.end = now;
  return archive(g, week, week.entries.find((s) => s.id === m.weekly), m);
}
const crossingRoutes = {
  landing: { name: "先取渡口", site: "chaisang-woods", objective: "夺下柴桑林地的渡头", effect: "夺下渡头后，横江守军撤走约六分之一兵力，均为火船工兵。" },
  stores: { name: "先保粮道", site: "wujun-fields", objective: "驱走吴郡粮田的劫粮队", effect: "护住粮道后，横江守军兵力不变，我军在决战全程获得 18% 攻击加成。" }
};
function crossingBrief(state) {
  const chapter = state.crossing, route2 = crossingRoutes[chapter == null ? void 0 : chapter.route];
  if (!chapter) return { step: "scout", detail: "江东来报，横江江面出现成排空船。派斥候沿岸查探。" };
  if (!route2) return { step: "choose", detail: "斥候回报：火船将在第二回合顺流而下。先占渡头可以削减敌军，先护粮道可以增强我军。" };
  if (chapter.cleared) return { step: "clear", route: route2, detail: "渡头已换上我军旗号。粮船每分钟运回 12 粮，最多积存 5 船，在领地补给中领取。" };
  const secured = Object.hasOwn(state.territory, route2.site);
  return {
    step: secured ? "final" : "advance",
    route: route2,
    target: secured ? "huochuan" : route2.site,
    detail: secured ? route2.effect + " 弓兵满三分之一可截火，或用四分之一工兵断缆。" : route2.objective + "。" + route2.effect
  };
}
function crossingTarget(state, id, target) {
  if (id !== "huochuan" || crossingBrief(state).step !== "final") return target;
  const route2 = state.crossing.route;
  const withdrawn = Math.round(target.troops * 14 / 88);
  if (route2 === "landing") return { ...target, crossingRoute: route2, troops: target.troops - withdrawn, defenders: { ...target.defenders, engineer: target.defenders.engineer - withdrawn } };
  return { ...target, crossingRoute: route2, supplyAttack: 0.18 };
}
function crossingFreight(chapter, now, claim) {
  if (!(chapter == null ? void 0 : chapter.cleared)) return 0;
  const periods = Math.floor((now - chapter.collected) / 6e4);
  if (periods < 1) return 0;
  if (claim) chapter.collected = periods >= 5 ? now : chapter.collected + periods * 6e4;
  return Math.min(5, periods) * 12;
}
const names = { volley: "弓兵截火", cable: "工兵断缆", impact: "迎击火船" };
function preparationMode(b, army) {
  const n = b.total(army);
  return army.bow * 3 >= n ? "volley" : army.engineer * 4 >= n ? "cable" : "impact";
}
function allocate(b, weights, count2, stock) {
  const total = b.total(weights), mode = preparationMode(b, weights);
  const lo = b.spearRoster(0), hi = Object.fromEntries(b.unitIds.map((k) => [k, stock ? stock[k] : count2]));
  const bows = Math.ceil(count2 / 3), engineers = Math.ceil(count2 / 4);
  if (mode === "volley") lo.bow = bows;
  else {
    hi.bow = Math.min(hi.bow, bows - 1);
    if (mode === "cable") lo.engineer = engineers;
    else hi.engineer = Math.min(hi.engineer, engineers - 1);
  }
  if (b.unitIds.some((k) => lo[k] > hi[k]) || b.total(hi) < count2) return null;
  const army = { ...lo };
  for (let n = b.total(army); n < count2; n++) {
    let best = null, deficit = -Infinity;
    for (const k of b.unitIds) {
      const need = weights[k] * count2 / total - army[k];
      if (army[k] < hi[k] && need > deficit) {
        best = k;
        deficit = need;
      }
    }
    army[best]++;
  }
  return army;
}
function selectPreparationTeam(g, preferred) {
  const ranked = g.state.owned.slice().sort((a, b) => g.heroRecord(b).level - g.heroRecord(a).level || a - b);
  return Array.from(/* @__PURE__ */ new Set([...preferred.filter((i) => ranked.includes(i)), ...ranked])).slice(0, 3);
}
function plannedArmy(b, weights, limit) {
  return allocate(b, weights, limit, null);
}
function availableArmy(b, draft, stock) {
  for (let n = Math.min(b.total(draft.army), b.total(stock)); n >= b.MIN_TROOPS; n--) {
    const army = allocate(b, draft.weights, n, stock);
    if (army) return army;
  }
  return null;
}
function preparationStatus(g, b) {
  const d = g.state.preparation;
  if (!d) return null;
  const missing = Object.fromEntries(b.unitIds.map((k) => [k, Math.max(0, d.army[k] - g.field.available()[k])]));
  const needed = b.total(missing), n = b.total(d.army), limit = g.commandLimit(d.team);
  const food = b.large ? g.marchFood(n, g.campaignTarget(d.target)) : 0;
  const blocked = g.state.wallet.food < food ? "行粮不足，需 " + food + " 粮草。" : g.field.busy(d.team) || !needed && g.field.orderBlock(d.target, d.team, d.army) ? "所需兵将或目标已被占用，请核对在外部队。" : d.team.some((i) => !g.state.owned.includes(i)) || n > limit ? "武将或统兵上限已变化，请重新备战。" : g.campaignLock(d.target) || "";
  const room = g.freeBeds();
  const hint = needed > room ? "驻军空位 " + room + "，尚缺 " + needed + " 人。可升级主城，或按现兵重配。" : "";
  return {
    missing,
    needed,
    count: n,
    limit,
    blocked,
    hint,
    ready: !blocked && !needed,
    name: names[preparationMode(b, d.weights)],
    shortage: b.unitIds.filter((k) => missing[k]).map((k) => b.unitTypes[k].name + " " + missing[k] + " 人").join("、")
  };
}
const waterSites = {
  "ford-bridge": {
    road: "bridge",
    name: "架桥夺渡",
    kind: "渡口军情",
    region: "central",
    geo: [112.04, 32.18],
    enemy: "汉水拒渡军",
    troops: 23,
    formation: "square",
    march: 8500,
    loot: { stone: 52 },
    defenders: { spear: 13, horse: 3, engineer: 4, bow: 3 },
    tip: "带至少 4 工兵架桥，首回合我军命中威力提高 40%；缺少工兵时涉水出击，威力降低 20%。胜得 52 石。"
  },
  "ford-hold": {
    road: "pickets",
    name: "列枪守埠",
    kind: "渡口军情",
    region: "central",
    geo: [112.46, 31.85],
    enemy: "突渡骑队",
    troops: 27,
    formation: "wedge",
    march: 7e3,
    loot: { food: 68 },
    defenders: { spear: 4, horse: 16, engineer: 3, bow: 4 },
    tip: "选方圆阵，前两回合各自开局仍有 8 长矛兵时，守军该回合命中威力降低 35%。想守两回合，可多带几名长矛兵。胜得 68 粮。"
  },
  "river-skiffs": {
    road: "skiffs",
    name: "轻舟抢滩",
    kind: "水路军情",
    region: "east",
    geo: [117.69, 31.57],
    enemy: "滩头船匠营",
    troops: 17,
    formation: "wedge",
    march: 1e4,
    loot: { food: 48 },
    defenders: { spear: 2, horse: 2, engineer: 10, bow: 3 },
    tip: "全队至多 22 人且至少 6 弓兵，可走浅汊，去程减半、首回合我军命中威力提高 45%。增兵可强攻，但会失去轻舟优势。胜得 48 粮。"
  },
  "river-cargo": {
    road: "boarding",
    name: "截取辎船",
    kind: "水路军情",
    region: "east",
    geo: [118.35, 31.33],
    enemy: "辎船护卫",
    troops: 29,
    formation: "crane",
    march: 10500,
    loot: { wood: 35 },
    defenders: { spear: 11, horse: 2, engineer: 10, bow: 6 },
    tip: "发兵时配齐 6 弓兵、4 工兵，可在第二回合发动接舷合击，命中威力提高 30%。胜得 35 木，配齐船队另得 30 木。"
  }
};
function waterPlan(site, army, formation) {
  let met, crew;
  switch (site.road) {
    case "bridge":
      met = army.engineer >= 4;
      crew = "工兵 " + army.engineer + "/4";
      return { met, crew, label: met ? "架桥突击" : "涉水受阻", first: 1, last: 1, side: "ally", percent: met ? 40 : -20 };
    case "pickets":
      met = army.spear >= 8 && formation === "square";
      crew = "长矛兵 " + army.spear + "/8 · " + (formation === "square" ? "已选方圆阵" : "需选方圆阵");
      return { met, crew, label: "渡头枪垒", first: 1, last: 2, side: "enemy", percent: met ? -35 : 0 };
    case "skiffs": {
      const n = Object.values(army).reduce((a, b) => a + b, 0);
      met = n <= 22 && army.bow >= 6;
      crew = "全队 " + n + "/22 · 弓兵 " + army.bow + "/6";
      return { met, crew, label: "轻舟先射", first: 1, last: 1, side: "ally", percent: met ? 45 : 0, travel: met ? 0.5 : 1 };
    }
    case "boarding":
      met = army.engineer >= 4 && army.bow >= 6;
      crew = "弓兵 " + army.bow + "/6 · 工兵 " + army.engineer + "/4";
      return { met, crew, label: "接舷合击", first: 2, last: 2, side: "ally", percent: met ? 30 : 0, wood: met ? 30 : 0 };
    default:
      return null;
  }
}
function waterHit(e) {
  if (e.veteran) return e.label + " · " + e.crew + " · 命中威力 " + (e.percent > 0 ? "+" : "") + e.percent + "%";
  const side = e.side === "ally" ? "敌军" : "我军";
  const change = e.delta === 0 ? "减员人数未变" : (e.delta > 0 ? "多损失 " : "少损失 ") + Math.abs(e.delta) + " 人";
  return e.label + "（" + e.crew + "，" + (e.met ? "达标" : "未达标") + "）· " + side + change;
}
function waterResult(r) {
  const events2 = r.rounds.map((turn, i) => {
    const e = turn.water;
    if (!e) return "";
    return "第 " + (i + 1) + " 回合 " + waterHit(e);
  }).filter(Boolean);
  if (!events2.length) events2.push("战斗在战法回合前结束。");
  const rewards = Object.entries(r.loot || {}).map(([k, n]) => ({ wood: "木材", stone: "石料", food: "粮草" }[k] || k) + " +" + n).join("、");
  return events2.join("。") + "。" + (r.road.crew ? "出发编队 · " + r.road.crew + "。" : "") + "减员差额按同次命中移除本战法计算。" + (rewards ? "归营所得 " + rewards + (r.road.wood ? "（含接舷额外 " + r.road.wood + " 木）" : "") + "。" : "本场无胜利物资。");
}
const districts = {
  west: { gate: "jiange", name: "剑阁军情 · 汉中粮道", dispatch: "汉中粮车将过剑阁。" },
  central: { gate: "xiangyang", name: "襄阳军情 · 汉水渡口", dispatch: "汉水渡口告急，可架桥夺渡，也可布枪阵守埠。" },
  east: { gate: "hefei", name: "合肥军情 · 江东水路", dispatch: "江东两路船讯已到，可轻舟抢滩，也可合兵截船。" }
};
function lastOrder(state, region) {
  var _a, _b;
  return region === "west" ? state.roadDay : (_b = (_a = state.waterDays) == null ? void 0 : _a[region]) != null ? _b : -1;
}
const escort = "road-escort", relief = "road-relief";
const grain = 40, extraGrain = 20, riders = 4, merit = 16;
const roadDay = (now) => Math.floor((now + 8 * 36e5) / 864e5);
const roadSites = {
  ...waterSites,
  [escort]: {
    road: "escort",
    name: "栈道护粮",
    kind: "粮道军情",
    region: "west",
    geo: [106.05, 32.68],
    enemy: "劫粮弓手",
    troops: 14,
    formation: "crane",
    march: 6e3,
    loot: {},
    defenders: { spear: 2, horse: 1, engineer: 0, bow: 11 },
    tip: "敌阵有 11 名弓手，骑兵占优。胜后护回 " + grain + " 粮；编入至少 " + riders + " 骑可多带回 " + extraGrain + " 粮，随下一次农田收获到账。"
  },
  [relief]: {
    road: "relief",
    name: "迎击援军",
    kind: "粮道军情",
    region: "west",
    geo: [106.58, 32.92],
    enemy: "山外援军",
    troops: 27,
    formation: "square",
    march: 1e4,
    loot: {},
    defenders: { spear: 17, horse: 3, engineer: 4, bow: 3 },
    tip: "敌阵有 17 名长矛兵，工兵占优。须带将出战。胜后每位上阵武将额外获得 " + merit + " 战功；粮车自行撤回，本次无护粮收成。"
  }
};
function roadReceipt(site, army, won, formation) {
  const plan2 = waterPlan(site, army, formation);
  if (plan2) return { choice: site.road, grain: 0, merit: 0, crew: plan2.crew, wood: won ? plan2.wood || 0 : 0 };
  const bonus = site.road === "escort" && army.horse >= riders;
  return {
    choice: site.road,
    grain: won && site.road === "escort" ? grain + (bonus ? extraGrain : 0) : 0,
    merit: won && site.road === "relief" ? merit : 0,
    bonus: won && bonus
  };
}
function roadResult(r) {
  const v = r.road;
  if (!v) return "";
  if (waterSites[r.targetId]) return waterResult(r);
  if (r.outcome !== "win") return "粮队撤回，本次未带回护粮或额外战功。";
  if (v.choice === "escort") return "护粮 " + v.grain + " 随农田收获。" + (v.bonus ? "骑兵接应，多带回 " + extraGrain + " 粮。" : "");
  return "击退援军，每位上阵武将额外获得 " + v.merit + " 战功。";
}
const convoySite = "hanzhong-woods";
const freight = { deposit: 40, min: 8, max: 16 };
const routes = {
  valley: { name: "沿谷栈道", enemy: "栈道游寇", march: 18e3, troops: 8, formation: "crane", loot: { wood: 20, stone: 15 } },
  ridge: { name: "翻越短岭", enemy: "短岭伏兵", march: 8e3, troops: 12, formation: "wedge", loot: { wood: 30, stone: 20 } }
};
function convoyRoute(id, bridge, ridgeCavalry = false) {
  if (id !== "valley" && id !== "ridge") return null;
  const route2 = routes[id];
  const effect = id === "valley" && (bridge === "repair" || bridge === "detour") ? bridge : null;
  return {
    ...route2,
    id,
    effect,
    kind: "护运委托",
    region: "west",
    level: 2,
    march: effect === "repair" ? 12e3 : effect === "detour" ? 22e3 : route2.march,
    ...id === "ridge" ? ridgeCavalry ? { enemy: "短岭拒马队", formation: "square", defenders: { spear: 7, horse: 1, engineer: 2, bow: 2 }, scouting: "上次短岭护卫中骑兵至少占一半，守军换方圆阵、设七矛拒马。" } : { scouting: "短岭伏兵沿用锋矢阵。若本趟骑兵至少占一半，结算后下趟改设拒马。" } : {},
    troops: effect === "detour" ? 6 : route2.troops
  };
}
function returnedGrain(outcome) {
  return outcome === "win" ? freight.deposit : outcome === "draw" ? 30 : 20;
}
const key = "sanguo-rise-v1";
function readSave() {
  return localStorage.getItem(key);
}
function writeSave(raw) {
  localStorage.setItem(key, raw);
}
Promise.resolve();
let offset = 0;
const clockNow = () => Date.now() + offset;
const resourceBuildings = ["farm", "forest", "quarry"];
const storageBatches = 5;
const supplyPeriod = (level) => 1e4 * (1 + level);
function beginBatch(spec, now) {
  return { type: spec.type, amount: spec.amount, seconds: spec.seconds, end: now + spec.seconds * 1e3, bank: 0, batches: 0 };
}
function inventory(job, next, now) {
  const batches2 = job.batches || 0, bank = job.bank || 0;
  if (batches2 === storageBatches || now < job.end) return { ...job, batches: batches2, bank };
  const additional = Math.min(storageBatches - batches2 - 1, Math.floor((now - job.end) / (1e3 * next.seconds)));
  return {
    ...beginBatch(next, job.end + additional * next.seconds * 1e3),
    batches: batches2 + 1 + additional,
    bank: bank + job.amount + additional * next.amount
  };
}
const shudaoSites = {
  "shu-bandits": { name: "涪道山贼营", kind: "普通营寨", region: "west", geo: [104.79, 31.44], enemy: "劫粮山贼", troops: 6, formation: "crane", terrain: "food", march: 12500, loot: { food: 45, wood: 24 }, respawn: 6e4 },
  "shu-pass": { name: "剑阁前哨", kind: "精锐营寨", region: "west", geo: [105.49, 32.28], enemy: "关隘叛军", troops: 16, formation: "square", terrain: "stone", march: 18e3, loot: { stone: 65, wood: 35 }, respawn: 9e4 }
};
function patrolAt(now) {
  const start = Math.floor(now / 8e4) * 8e4;
  return { kind: "patrol", targetId: "shu-bandits", start, arrive: start + 4e4, battleEnd: start + 51e3, end: start + 8e4 };
}
function marchView(m, kind) {
  const { targetId, start, arrive, battleEnd, end } = m;
  return { kind, targetId, start, arrive, battleEnd, end };
}
function corridorSnapshot(slots, own, now) {
  const patrol = patrolAt(now), marches = [patrol], sites2 = {};
  for (const id of Object.keys(shudaoSites)) {
    const m = slots[id];
    if (m && m.end > now) marches.push(marchView(m, m.owner === own ? "ally" : "other"));
    let state = "idle", until = 0;
    if (m && m.until > now) {
      state = now < m.arrive ? "claimed" : now < m.battleEnd ? "fight" : "cooldown";
      until = state === "claimed" ? m.arrive : state === "fight" ? m.battleEnd : m.until;
    } else if (patrol.targetId === id && patrol.arrive <= now && now < patrol.battleEnd) {
      state = "patrol";
      until = patrol.battleEnd;
    }
    sites2[id] = { state, until, departureHint: departureBlock(id, slots, now, shudaoSites[id].march) };
  }
  return { now, sites: sites2, marches };
}
function departureBlock(id, slots, now, travel) {
  var _a;
  if (((_a = slots[id]) == null ? void 0 : _a.until) > now) return "已有部队优先接战或守军正在补充，请查看蜀道军情。";
  const p = patrolAt(now + travel);
  if (p.targetId === id && now + travel >= p.arrive && now + travel < p.battleEnd) return "巡军将先抵达山贼营，请稍候或改攻剑阁前哨。";
  return "";
}
function personalSlots(state) {
  const slots = {};
  for (const m of [state.mission, ...state.wings || [], ...state.reports]) {
    if (!m || !Object.hasOwn(shudaoSites, m.targetId) || slots[m.targetId]) continue;
    slots[m.targetId] = { ...m, owner: "local", until: m.battleEnd + (m.outcome === "win" ? shudaoSites[m.targetId].respawn : 4e3) };
  }
  return slots;
}
const HOUR = 36e5;
function newRecruitment(now) {
  return {
    cursor: now,
    pity: { normal: 0, elite: 0 },
    seals: 0,
    cloth: 0,
    credit: 36,
    results: [],
    cosmetics: [],
    equipped: {},
    daily: { day: -1, production: 0, trained: false, fought: false, paidProduction: false, paidTraining: false }
  };
}
function accrue(r, now) {
  const hours = Math.max(0, Math.floor((now - r.cursor) / HOUR));
  r.cursor += hours * HOUR;
  return hours;
}
function refreshDay(r, now) {
  const day = Math.floor((now + 8 * HOUR) / (24 * HOUR));
  if (day <= r.daily.day) return false;
  r.daily = { day, production: 0, trained: false, fought: false, paidProduction: false, paidTraining: false };
  return true;
}
const byGrade = Object.fromEntries(["常备", "精英", "名将"].map((grade) => [grade, officers.flatMap((h, i) => h.grade === grade ? [i] : [])]));
function probabilities(pool, miss) {
  if (pool === "normal") return miss >= 19 ? [0, 99.5, 0.5] : [91, 8.5, 0.5];
  return miss >= 79 ? [0, 0, 100] : [79, 19, 2];
}
function roll(r, pool, random) {
  const [, elite2, legend] = probabilities(pool, r.pity[pool]);
  const roll2 = random() * 100;
  const grade = roll2 < legend ? "名将" : roll2 < legend + elite2 ? "精英" : "常备";
  const list = byGrade[grade];
  r.pity[pool] = (pool === "normal" ? grade !== "常备" : grade === "名将") ? 0 : r.pity[pool] + 1;
  if (pool === "elite") r.seals++;
  return list[Math.floor(random() * list.length)];
}
const gateRequirements = { town: 2, lands: 2 };
function frontierPlan(g, b, now) {
  var _a, _b, _c;
  const s = g.state, ids = Object.keys(b.regions);
  const established = Object.keys(s.territory).length || Object.keys(s.campaign).length;
  if (!s.guideDone || !established && !s.reports.length) return null;
  const sites2 = Object.entries(b.targets).filter(([, t]) => !t.archived);
  const routes2 = ids.map((id2) => {
    const [gateId2, gate2] = sites2.find(([, t]) => t.campaign && t.region === id2);
    const lands3 = sites2.filter(([, t]) => t.region === id2 && t.yield).sort((a, b2) => a[1].level - b2[1].level);
    return { id: id2, name: b.regions[id2].name, gateId: gateId2, gate: gate2, lands: lands3, count: g.controlled(id2), done: !!s.campaign[gateId2] };
  });
  const open = routes2.filter((r) => !r.done);
  const focus = open.find((r) => r.id === s.frontRegion) || open.slice().sort((a, b2) => b2.count - a.count)[0] || routes2[0];
  const { id, gate, gateId, count: count2, lands: lands2 } = focus, needs = gateRequirements;
  const reward = b.victoryLoot(gate, g.regionalPact(id));
  const priced = (cost) => Object.entries(cost).map(([k, n]) => g.resources[k][0] + " " + n).join("、");
  const beat = Object.keys(b.formations).find((k) => b.formations[k].beats === gate.formation);
  const labels2 = lands2.map(([key2, t]) => (Object.hasOwn(s.territory, key2) ? "已占 " : "未占 ") + t.name);
  const plan2 = {
    routes: routes2,
    focus,
    collapsed: !!s.frontCollapsed,
    complete: routes2.length - open.length,
    title: gate.name + " · " + (g.campaignLock(gateId) ? "准备进军" : "关卡可攻"),
    progress: "本区资源地 " + count2 + " / " + lands2.length + "，破关需 " + needs.lands + " 块 · 主城 " + s.levels.town + " 级（需 " + needs.town + " 级）",
    holdings: labels2.join("、"),
    reward: "首胜可得 " + priced(reward) + "，全军攻击永久 +5%。",
    pact: ((_a = g.regionalPact(id)) == null ? void 0 : _a.name) || "",
    canPact: count2 > 0 && !g.regionalPact(id),
    detail: "",
    action: null,
    support: null
  };
  if (!open.length) {
    plan2.title = "三关均已告捷";
    plan2.progress = routes2.map((r) => r.gate.name + " ✓").join("　");
    plan2.detail = "三路首胜均已结算，可以继续经营领地和探索沙盘。";
    plan2.action = { op: "map", id, label: "自由探索沙盘" };
    return plan2;
  }
  const land2 = lands2.find(([key2]) => !Object.hasOwn(s.territory, key2));
  const [targetId, target] = count2 < needs.lands && land2 ? land2 : [gateId, gate];
  const missing = [];
  if (count2 < needs.lands) missing.push("还需占 " + (needs.lands - count2) + " 块本区资源地");
  if (s.levels.town < needs.town) missing.push("主城需升至 " + needs.town + " 级");
  plan2.progress += "。" + (missing.length ? missing.join("，") : "已满足攻关条件");
  function supplyOr(cost, action) {
    const short = Object.entries(cost).filter(([k, n]) => s.wallet[k] < n);
    if (!short.length) return action;
    const [key2] = short[0], building = { food: "farm", wood: "forest", stone: "quarry" }[key2];
    const inventory2 = g.production(building, now);
    const wait = Math.max(0, Math.ceil((inventory2.end - now) / 1e3));
    return {
      op: "work",
      id: building,
      label: inventory2.batches ? "领取" + g.buildings[building].name + "产出" : "等待" + g.resources[key2][0] + " · " + wait + " 秒",
      disabled: !inventory2.batches,
      detail: "尚缺" + priced(Object.fromEntries(short.map(([k, n]) => [k, n - s.wallet[k]]))) + "。" + g.buildings[building].name + "会自动生产。"
    };
  }
  function recruit() {
    const job = s.jobs.camp;
    if (job) {
      const left = Math.max(0, Math.ceil((job.end - now) / 1e3));
      return { op: "work", id: "camp", disabled: left > 0, label: left ? "练兵中 · " + left + " 秒" : "点兵入伍", detail: "军营已有 " + job.amount + " 名士兵正在训练。" };
    }
    const spec = g.jobSpec("camp", "spear");
    return supplyOr(spec.cost, { op: "work", id: "camp", label: "征长矛兵 · " + priced(spec.cost), detail: "先补兵再出征，当前在册 " + s.wallet.troops + " 人。" });
  }
  if (s.mission || ((_b = s.hunt) == null ? void 0 : _b.active)) {
    plan2.detail = s.armyVersion === 2 ? "可在诸军调度查看战况，另选空闲三将继续出征。" : s.mission ? "部队已出征至" + (((_c = b.reportTarget(s.mission)) == null ? void 0 : _c.name) || "野外营地") + "，归营后即可再战。" : "部队正在天下讨寇，归营后即可再战。";
    plan2.action = { op: s.mission ? "mission" : "hunt", label: "查看在外部队" };
  } else if (targetId === gateId && s.levels.town < needs.town) {
    const cost = g.buildings.town.costs[s.levels.town - 1];
    plan2.action = supplyOr(cost, { op: "upgrade", id: "town", label: "升级主城 · " + priced(cost), detail: "占地已达标。升级主城后可以编队攻关。" });
    plan2.detail = plan2.action.detail;
  } else if (s.wallet.troops < b.MIN_TROOPS) {
    plan2.action = recruit();
    plan2.detail = plan2.action.detail + " 最少 " + b.MIN_TROOPS + " 人可出征。";
  } else {
    plan2.detail = targetId === gateId ? gate.name + "守军 " + gate.troops + " 人，" + b.formations[gate.formation].name + "。可用" + b.formations[beat].name + "克阵。" : "下一块是" + target.name + "，" + target.enemy + " " + target.troops + " 人。占领后可手动领取" + g.resources[target.land][0] + "。";
    plan2.action = { op: "site", id: targetId, label: "编队攻" + target.name };
    if (s.wallet.troops < target.troops && s.wallet.troops < g.troopCap()) {
      plan2.support = recruit();
      plan2.detail += " 我军 " + s.wallet.troops + " 人，可先补兵。";
    }
  }
  return plan2;
}
function firstMarch(game, battle, now) {
  var _a;
  const s = game.state;
  if (s.guideDone) return null;
  const step = (number2, title, description, action, code, extra = {}) => ({ number: number2, title, description, action, code, ...extra });
  const seconds = (end) => Math.max(0, Math.ceil((end - now) / 1e3));
  if (s.mission) {
    const m = s.mission, p = battle.progress(m, now);
    if (m.grid) return step(5, "九宫出征 · " + battle.targets[m.targetId].name, "在沙盘查看行军进度并指挥部队，归营后查看战报。", "查看沙盘", "resume");
    const phase = { march: "行军中", fight: "正在自动交战", return: "正在回营", done: "正在结算" }[p.phase];
    return step(5, phase, "部队会自动战斗和回城。归营后，这里会出现战报。", seconds(m.end) ? "距归营 " + seconds(m.end) + " 秒" : "正在收取战报", "wait", { waiting: true });
  }
  const report2 = s.reports[0];
  if (report2) return step(5, "首战" + battle.outcomes[report2.outcome] + "，战报已到", report2.count + " 人出征，" + report2.player + " 人归营。打开战报看将领出手和双方伤亡。", "查看首战战报", "report");
  if ((_a = s.hunt) == null ? void 0 : _a.active) return step(4, "讨寇部队已出城", "等这支部队归营后，就能继续首战。", "等待归营", "wait", { waiting: true });
  if (!s.owned.length && s.wallet.orders > 0)
    return step(1, "招来第一位武将", "用 1 张普通券招将。稍后这位武将会带队出征。", "招募一次 · 1 普通券", "recruit");
  const count2 = battle.total(s.units), kinds2 = battle.unitIds.filter((k) => s.units[k] > 0);
  const unit = s.units.spear ? "bow" : "spear", spec = game.jobSpec("camp", unit);
  const number = count2 >= battle.MIN_TROOPS ? 3 : 2;
  function gather(id, why) {
    const stock = game.production(id, now), name = id === "farm" ? "粮草" : "木材";
    if (stock.batches) return step(number, "收取成熟的" + name, why, "收取 " + stock.bank + " " + name, "gather-" + id);
    return step(number, "等待" + name + "入库", why, seconds(stock.end) + " 秒后可收取", "wait", { waiting: true });
  }
  const job = s.jobs.camp;
  if (job && count2 < game.troopCap()) {
    const name = battle.unitTypes[job.unit || "spear"].name;
    if (now >= job.end) return step(number, "士兵练好了", "点兵后，" + name + "会加入你的队伍。", "点兵入伍 · " + name + " × " + Math.min(job.amount, game.troopCap() - count2), "collect-" + (job.unit || "spear"));
    if (!s.harvests && game.production("farm", now).batches) return gather("farm", "军营正在练兵。趁这段时间收粮，军营会继续训练。");
    return step(number, name + "正在训练", "不用反复点击。练好后，这个按钮会变成「点兵入伍」。", "训练中 · " + seconds(job.end) + " 秒", "wait", { waiting: true });
  }
  if (battle.large && count2 < 1e3 || count2 < battle.MIN_TROOPS || kinds2.length === 1 && (!battle.large || count2 < 1e3) && count2 < game.troopCap() && game.canAfford(spec.cost)) {
    if (s.wallet.food < spec.cost.food) return gather("farm", "粮草不足。农田会自动生产，收粮后就能继续征兵。");
    if (s.wallet.wood < spec.cost.wood) return gather("forest", "木材不足。林场会自动生产，收取后就能继续征兵。");
    const name = battle.unitTypes[unit].name;
    const lead = s.owned.length ? game.heroes[s.owned[0]].name + "已就位。" : "";
    return step(number, number === 2 ? "训练第一队士兵" : "给队伍补上第二种兵", lead + "训练" + name + "需要 " + spec.cost.food + " 粮草、" + spec.cost.wood + " 木材。", "训练" + name, "train-" + unit);
  }
  if (!s.harvests && game.production("farm", now).batches) return gather("farm", "出征前收下已经成熟的粮草，之后仍会自动生长。");
  const army = battle.spearRoster(0);
  let total = 0;
  const ceiling = battle.large ? 1e3 : 14;
  if (battle.large && s.wallet.food < 25) return gather("farm", "备足行粮再出发。");
  while (total < Math.min(count2, ceiling)) {
    for (const k of kinds2) if (army[k] < s.units[k] && total < ceiling) {
      army[k]++;
      total++;
    }
  }
  const team = s.owned.slice(0, 1), leader = team.length ? game.heroes[team[0]].name : "青川守军";
  const roster2 = kinds2.filter((k) => army[k]).map((k) => battle.unitTypes[k].name + " " + army[k]).join("、");
  return step(4, "首战编队已备好", leader + "领" + roster2 + "。敌方有 " + battle.targets.bandits.troops + " 人，已选能克制雁行阵的锋矢阵。", "出征流寇营地 · " + total + " 人", "dispatch", { army, team, total });
}
const town = { "minutes": 30, "rotation": ["raid", "merchant", "scholar"] };
const field = { "minutes": 20, "rotation": ["convoy", null] };
const events = { "raid": { "title": "流寇夜袭粮仓", "text": "斥候发现流寇正沿河摸向粮仓。可以提前布置拒马，或遣轻装队追回少量粮草。", "choices": { "stockade": { "label": "扎设拒马", "cost": { "wood": 14 }, "reward": { "food": 42 } }, "scouts": { "label": "派斥候追回少量粮草", "cost": { "wood": 6 }, "reward": { "food": 16 } } } }, "merchant": { "title": "游商换石", "text": "游商愿以低价出清石料，只在本轮军情内交易。", "choices": { "trade": { "label": "以粮换石", "cost": { "food": 20 }, "reward": { "stone": 26 } } } }, "scholar": { "title": "名士来访", "text": "名士带来举荐信。可收下普通荐书，也可备礼请他引荐名将。", "choices": { "letter": { "label": "收下普通荐书", "cost": {}, "reward": { "orders": 1 } }, "banquet": { "label": "备礼求精英荐书", "cost": { "wood": 20 }, "reward": { "elite": 1 } } } }, "convoy": { "title": "蜀道敌粮过境", "text": "敌军车队将经过绵谷栈道。骑兵在窄道受限，先看敌情再决定是否派队截粮。每轮可出征一次，告捷后带回缴获。", "target": "news-convoy" } };
const targets = { "news-convoy": { "name": "绵谷敌粮队", "kind": "突发军情", "region": "west", "geo": [105.19, 31.71], "newsOrigin": [104.07, 30.67], "enemy": "敌军护粮队", "troops": 12, "formation": "wedge", "defenders": { "spear": 5, "horse": 4, "engineer": 1, "bow": 2 }, "march": 12e3, "loot": { "food": 85, "wood": 24 }, "news": "convoy" } };
const config = {
  town,
  field,
  events,
  targets
};
const militaryTargets = config.targets;
function currentNews(state, scope, now) {
  var _a;
  const { minutes, rotation } = config[scope];
  const interval2 = minutes * 6e4;
  const slot = Math.floor(now / interval2), id = rotation[slot % rotation.length];
  if (!id) return null;
  return {
    ...config.events[id],
    id,
    scope,
    slot,
    expires: (slot + 1) * interval2,
    resolved: ((_a = state.newsResolved) == null ? void 0 : _a[scope]) === slot
  };
}
function initBattle(large = false) {
  const ROUND_MS = 1150;
  const RETURN_MS = 3500;
  const MIN_TROOPS = large ? 300 : 6;
  const CRIT_MULTIPLIER = 1.55;
  const formations2 = {
    wedge: { name: "锋矢阵", sign: "▲", beats: "crane", desc: "集中冲锋，克雁行" },
    square: { name: "方圆阵", sign: "◆", beats: "wedge", desc: "列阵固守，克锋矢" },
    crane: { name: "雁行阵", sign: "◈", beats: "square", desc: "两翼展开，克方圆" }
  };
  const targets2 = {
    bandits: { name: "流寇营地", kind: "打野", troops: 6, formation: "crane", march: 5e3, pos: [50, 82], loot: { food: 45, wood: 30 } },
    rival: { name: "白石城", kind: "模拟 PK", troops: 12, formation: "square", march: 7500, pos: [61, 19], loot: { wood: 50, stone: 45 } }
  };
  const worldSites = [
    ["ford-farm", "河湾粮田", "food", 1, "流寇斥候", 6, "crane", [31, 66]],
    ["terrace-farm", "南坡梯田", "food", 2, "黄巾掠粮队", 11, "square", [31, 82]],
    ["reed-farm", "金穗长畦", "food", 3, "黄巾屯卫", 18, "wedge", [57, 78]],
    ["pine-woods", "松风林地", "wood", 1, "盗木山贼", 6, "wedge", [20, 44]],
    ["cedar-woods", "青杉古林", "wood", 2, "山贼弓队", 12, "crane", [31, 28]],
    ["cloud-woods", "云岭密林", "wood", 3, "黑山重卫", 19, "square", [50, 19]],
    ["gravel-mine", "白砂矿场", "stone", 1, "占矿游匪", 7, "square", [69, 57]],
    ["slate-mine", "青岩石矿", "stone", 2, "矿道伏兵", 13, "wedge", [76, 36]],
    ["ridge-mine", "铁脊石岭", "stone", 3, "铁岭匪首", 20, "crane", [83, 20]]
  ];
  const landTypes = {
    food: { name: "粮田", sign: "禾", loot: [55, 110, 190] },
    wood: { name: "林地", sign: "木", loot: [45, 95, 165] },
    stone: { name: "矿场", sign: "石", loot: [35, 75, 135] }
  };
  for (const [id, name, land2, level, enemy, troops2, formation, pos] of worldSites) {
    const type = landTypes[land2];
    targets2[id] = {
      name,
      kind: type.name,
      land: land2,
      level,
      enemy,
      troops: troops2,
      formation,
      pos,
      archived: true,
      march: 4e3 + level * 1300,
      loot: { [land2]: type.loot[level - 1] }
    };
  }
  const mapBounds = [72, 17, 138, 54];
  const regions = {
    west: { name: "益州 · 雍凉", bounds: [101.4, 27.8, 111.1, 37.8], pin: [103.8, 32.5], origin: [103.45, 32.65], originName: "青川城", landmark: "蜀道与秦岭", labels: [["秦岭", 108.8, 34.1], ["岷山", 102.5, 33.7], ["沔水", 108.7, 32.1], ["江水", 107.7, 29.2]] },
    central: { name: "中原 · 荆州", bounds: [108.65, 27.7, 117.5, 37.5], pin: [112.4, 34], origin: [110.55, 30.9], originName: "荆州前营", landmark: "河水与沔水", labels: [["河水", 112.2, 35.7], ["沔水", 110.5, 32.9], ["江水", 114.85, 29.15], ["洛阳", 112.45, 34.75]] },
    east: { name: "淮南 · 江东", bounds: [114.1, 27.1, 123.1, 36.9], pin: [120.6, 31.15], origin: [117.4, 29.15], originName: "江东前营", landmark: "淮水与江水", labels: [["淮水", 117, 33.25], ["江水", 120.4, 32.6], ["东海", 122.1, 29.3]] }
  };
  const overviewLabels = [["河西", 99.3, 39.6], ["关中", 108.8, 39.4], ["幽州", 117.1, 42.2], ["辽东", 126, 42.8], ["交州", 107.7, 22.5], ["东海", 128, 27.5]];
  const historicalSites = [
    ["chengdu-fields", "west", "成都粮田", "food", 1, "蜀郡流寇", 6, "crane", [104.07, 30.67]],
    ["hanzhong-woods", "west", "汉中林地", "wood", 2, "沔北伏兵", 11, "wedge", [107.03, 33.07]],
    ["qishan-quarry", "west", "祁山矿道", "stone", 3, "陇右重卫", 18, "square", [105.22, 34.2]],
    ["jiangling-fields", "central", "江陵屯田", "food", 1, "江陵游寇", 7, "square", [112.25, 30.33]],
    ["wan-quarry", "central", "宛城石场", "stone", 2, "南阳山匪", 12, "crane", [112.53, 33]],
    ["xu-woods", "central", "许都林地", "wood", 3, "颍川弓队", 19, "wedge", [113.82, 34.05]],
    ["chaisang-woods", "east", "柴桑林地", "wood", 1, "柴桑水寇", 7, "wedge", [115.86, 29.68]],
    ["wujun-fields", "east", "吴郡粮田", "food", 2, "吴郡劫粮队", 13, "square", [120.62, 31.31]],
    ["jianye-quarry", "east", "建业石场", "stone", 3, "石头城重卫", 20, "crane", [118.76, 32.17]]
  ];
  for (const [id, region, name, land2, level, enemy, troops2, formation, geo] of historicalSites) {
    const type = landTypes[land2];
    targets2[id] = {
      name,
      kind: type.name,
      region,
      geo,
      land: land2,
      terrain: land2,
      level,
      enemy,
      troops: troops2,
      formation,
      march: 4e3 + level * 1300,
      loot: { [land2]: type.loot[level - 1] },
      yield: [6, 11, 18][level - 1]
    };
  }
  Object.assign(targets2, {
    jiange: { name: "剑阁", kind: "战役要地", region: "west", geo: [105.49, 32.28], enemy: "剑阁守军", troops: 22, formation: "square", march: 8500, loot: { elite: 2, stone: 75 }, campaign: true },
    xiangyang: { name: "襄阳", kind: "战役要地", region: "central", geo: [112.15, 32], enemy: "襄阳守军", troops: 26, formation: "wedge", march: 8500, loot: { elite: 2, food: 100 }, campaign: true },
    hefei: { name: "合肥", kind: "战役要地", region: "east", geo: [117.23, 31.9], enemy: "合肥守军", troops: 30, formation: "crane", march: 8500, loot: { elite: 2, wood: 90 }, campaign: true }
  });
  Object.assign(targets2, shudaoSites, roadSites, veteranSites, militaryTargets);
  for (const [id, target] of Object.entries(targets2)) {
    const battlefield = siteBattlefield(id, target.battlefield, Boolean(target.region && !target.land));
    if (battlefield) targets2[id] = { ...target, battlefield };
  }
  const unitTypes = {
    spear: { name: "长矛兵", short: "矛", beats: "horse", attack: 1, batch: 8, seconds: 8, cost: { food: 35, wood: 15 }, desc: "克制骑兵" },
    horse: { name: "骑兵", short: "骑", beats: "bow", attack: 1.14, batch: 5, seconds: 9, cost: { food: 50, wood: 10 }, desc: "克制弓兵" },
    engineer: { name: "工兵", short: "工", beats: "spear", attack: 0.88, batch: 4, seconds: 9, cost: { food: 30, wood: 25, stone: 10 }, desc: "克制长矛兵，攻城攻击 +55%" },
    bow: { name: "弓兵", short: "弓", beats: "engineer", attack: 1.06, batch: 6, seconds: 8, cost: { food: 30, wood: 25 }, desc: "克制工兵" }
  };
  const unitIds2 = Object.keys(unitTypes);
  const total = (roster2) => unitIds2.reduce((sum2, id) => sum2 + (roster2[id] || 0), 0);
  const spearRoster = (count2) => ({ spear: count2, horse: 0, engineer: 0, bow: 0 });
  function apportion(weights, count2) {
    const size = total(weights);
    if (!size) return spearRoster(0);
    const raw = unitIds2.map((id) => ({ id, share: count2 * (weights[id] || 0) / size }));
    const roster2 = Object.fromEntries(raw.map(({ id, share }) => [id, Math.floor(share)]));
    raw.sort((a, b) => b.share % 1 - a.share % 1);
    const unused = count2 - total(roster2);
    for (const { id } of raw.slice(0, unused)) roster2[id]++;
    return roster2;
  }
  function defendingArmy(target) {
    if (target.defenders) return { ...target.defenders };
    const tactic = tacticFor(target.terrain);
    if (tactic) return apportion(tactic.weights, target.troops);
    const weights = target.campaign ? { spear: 5, horse: 1, engineer: 2, bow: 4 } : {
      wedge: { spear: 2, horse: 5, engineer: 1, bow: 2 },
      square: { spear: 5, horse: 1, engineer: 3, bow: 1 },
      crane: { spear: 2, horse: 1, engineer: 1, bow: 6 }
    }[target.formation];
    return apportion(weights, target.troops);
  }
  function attackPower(army, enemy, siege, bonuses = {}, ledger, terrain2) {
    const enemyTotal = total(enemy);
    const strength = unitIds2.reduce((power, id) => {
      const unit = unitTypes[id];
      const counter = 0.52 * (enemy[unit.beats] || 0) / enemyTotal;
      const bonus = (id === "engineer" && siege ? 0.55 : 0) + (bonuses[id] || 0);
      const base = (army[id] || 0) * unit.attack;
      const terrainFactor = 1 + ((terrain2 == null ? void 0 : terrain2.units[id]) || 0) / 100;
      if (ledger && base && counter) {
        ledger.pairs.push({ from: id, to: unit.beats, percent: Math.round(counter * 1e3) / 10 });
        ledger.counterPower += base * counter * terrainFactor;
      }
      return power + base * (1 + counter + bonus) * terrainFactor;
    }, 0);
    if (ledger) ledger.withoutCounter = 1 - ledger.counterPower / strength;
    return strength;
  }
  const edgeFactor = (edge) => 1 + (edge ? formationEdge.power / 100 : 0);
  const groundFactor = (terrain2, formation) => 1 + ((terrain2 == null ? void 0 : terrain2.formations[formation]) || 0) / 100;
  function openingStrength(army, formation, target, bonus, pact, team = [], includeBonds = true) {
    var _a;
    const enemy = defendingArmy(target), enemyFormation = roundFormation(target, 1), terrain2 = terrainFor(target);
    const alliedEdge = formations2[formation].beats === enemyFormation;
    const enemyEdge = formations2[enemyFormation].beats === formation;
    const opponent = target.opposition || [];
    const { bonuses, rules } = resolveRound(team, {
      turn: 1,
      army,
      enemy,
      start: total(army),
      formation,
      siege: Boolean(target.campaign),
      edge: alliedEdge,
      countered: enemyEdge
    }, /* @__PURE__ */ new Set(), (pact == null ? void 0 : pact.guard) || 0, [], includeBonds);
    const defenceEffects = resolveRound(opponent, {
      turn: 1,
      army: enemy,
      enemy: army,
      start: target.troops,
      formation: enemyFormation,
      siege: false,
      edge: enemyEdge,
      countered: alliedEdge
    }, /* @__PURE__ */ new Set());
    const attack = attackPower(army, enemy, target.campaign, bonuses, null, terrain2) * edgeFactor(alliedEdge && !defenceEffects.rules.has("cancelEdge")) * groundFactor(terrain2, formation) * (1 + bonus + bonuses.attack + (target.supplyAttack || 0)) * (1 - defenceEffects.bonuses.guard);
    const defence = attackPower(enemy, army, false, defenceEffects.bonuses, null, terrain2) * edgeFactor(enemyEdge && !rules.has("cancelEdge")) * groundFactor(terrain2, enemyFormation) * (1 + (target.enemyBonus || 0) + (((_a = opponent[0]) == null ? void 0 : _a.attack) || 0) + defenceEffects.bonuses.attack) * (1 - bonuses.guard);
    const tactic = tacticAt(target.terrain, 1, army);
    const modifier = tactic && !tactic.blocked ? 1 + tactic.modifier / 100 : 1;
    const prepared = waterPlan(target, army, formation);
    const water = target.weekly ? weeklyTactic(target.weekly, 1, army, army, formation) : target.veteran ? veteranMove(target, 1, army, army) : (prepared == null ? void 0 : prepared.first) === 1 ? prepared : null;
    const opening = 1 + ((water == null ? void 0 : water.percent) || 0) / 100;
    const ratio = (tactic == null ? void 0 : tactic.side) === "enemy" ? attack / (defence * modifier) : attack * modifier / defence;
    return (water == null ? void 0 : water.side) === "enemy" ? ratio / opening : ratio * opening;
  }
  function afterLosses(roster2, count2) {
    const losses = apportion(roster2, count2);
    return Object.fromEntries(unitIds2.map((id) => [id, (roster2[id] || 0) - losses[id]]));
  }
  function simulate(army, formationId, target, random, bonus, team, pact) {
    var _a, _b, _c, _d;
    const terrain2 = terrainFor(target);
    function hit(attackers, defenders, advantage, side, mitigation, tactic, attackingRules, defendingRules, ledger, water, formation) {
      const force = attackers * 0.23 * edgeFactor(advantage) * groundFactor(terrain2, formation) * (1 - mitigation) * (0.8 + random() * 0.4);
      const lossFor = (multiplier) => Math.min(defenders, Math.max(1, Math.round(force * multiplier)));
      const modifier = tactic && !tactic.blocked ? 1 + tactic.modifier / 100 : 1;
      const waterFactor = 1 + ((water == null ? void 0 : water.percent) || 0) / 100;
      const base = lossFor(modifier * waterFactor);
      const baseRate = side === "ally" || target.practice === true ? 0.14 : 0.1;
      const baseChance = baseRate + (advantage ? formationEdge.critical / 100 : 0);
      const offensiveChance = (attackingRules == null ? void 0 : attackingRules.has("highCrit")) ? 0.5 : baseChance;
      const chance = (defendingRules == null ? void 0 : defendingRules.has("denyCrit")) ? 0 : offensiveChance;
      const criticalMultiplier = random() < chance ? CRIT_MULTIPLIER : 1;
      const loss2 = lossFor(modifier * waterFactor * criticalMultiplier);
      if (water) {
        water.delta = loss2 - lossFor(modifier * criticalMultiplier);
        if (water.weekly) water.prevented = lossFor(modifier * (1 + water.fullPercent / 100) * criticalMultiplier) - loss2;
        if (target.veteran === "chiying" && water.label === "回马再袭" || target.veteran === "huochuan" && water.label === "横江火攻")
          water.prevented = lossFor(modifier * 1.4 * criticalMultiplier) - loss2;
      }
      if (tactic) {
        tactic.difference = loss2 - lossFor(criticalMultiplier);
        tactic.prevented = tactic.blocked ? Math.abs(loss2 - lossFor((1 + tactic.modifier / 100) * criticalMultiplier)) : 0;
      }
      let matchup;
      if (ledger) {
        const sameRoll = modifier * waterFactor * criticalMultiplier;
        matchup = {
          pairs: ledger.pairs,
          edge: advantage,
          negated: ledger.rawEdge && !advantage,
          unitExtra: loss2 - lossFor(sameRoll * ledger.withoutCounter),
          formationExtra: advantage ? loss2 - lossFor(sameRoll / edgeFactor(true)) : 0
        };
      }
      return { side, loss: loss2, critical: loss2 > base, extra: loss2 - base, ...matchup ? { matchup } : {} };
    }
    const enemyArmy = defendingArmy(target);
    let playerUnits = { ...army };
    let enemyUnits = { ...enemyArmy };
    const rounds = [];
    const prepared = waterPlan(target, army, formationId);
    const used = /* @__PURE__ */ new Set(), enemyUsed = /* @__PURE__ */ new Set();
    let previousAllied = [], previousEnemy = [];
    while (total(playerUnits) && total(enemyUnits) && rounds.length < 6) {
      const turn = rounds.length + 1;
      const enemyFormation = roundFormation(target, turn);
      const playerHasEdge = formations2[formationId].beats === enemyFormation;
      const enemyHasEdge = formations2[enemyFormation].beats === formationId;
      const effects2 = resolveRound(team, {
        turn,
        army: playerUnits,
        enemy: enemyUnits,
        start: total(army),
        formation: formationId,
        siege: Boolean(target.campaign),
        edge: playerHasEdge,
        countered: enemyHasEdge
      }, used, (pact == null ? void 0 : pact.guard) || 0, previousAllied);
      const attackBonus = bonus + (target.supplyAttack || 0) + (((_a = team[0]) == null ? void 0 : _a.attack) || 0) + effects2.bonuses.attack;
      const opponent = target.opposition || [];
      const defence = opponent.length ? resolveRound(opponent, { turn, army: enemyUnits, enemy: playerUnits, start: target.troops, formation: enemyFormation, siege: false, edge: enemyHasEdge, countered: playerHasEdge }, enemyUsed, 0, previousEnemy) : null;
      previousAllied = effects2.events;
      previousEnemy = (defence == null ? void 0 : defence.events) || [];
      const mitigation = effects2.bonuses.guard;
      const tactic = tacticAt(target.terrain, turn, playerUnits);
      const water = target.weekly ? weeklyTactic(target.weekly, turn, army, playerUnits, formationId) : target.veteran ? veteranMove(target, turn, army, playerUnits) : prepared && turn >= prepared.first && turn <= prepared.last ? target.road === "pickets" ? waterPlan(target, playerUnits, formationId) : { ...prepared } : null;
      const allyLedger = target.practice ? { rawEdge: playerHasEdge, counterPower: 0, pairs: [] } : null;
      const enemyLedger = target.practice ? { rawEdge: enemyHasEdge, counterPower: 0, pairs: [] } : null;
      const enemyHit = hit(attackPower(enemyUnits, playerUnits, false, defence == null ? void 0 : defence.bonuses, enemyLedger, terrain2) * (1 + (target.enemyBonus || 0) + (((_b = opponent[0]) == null ? void 0 : _b.attack) || 0) + ((defence == null ? void 0 : defence.bonuses.attack) || 0)), total(playerUnits), enemyHasEdge && !effects2.rules.has("cancelEdge"), "enemy", mitigation, (tactic == null ? void 0 : tactic.side) === "enemy" ? tactic : null, defence == null ? void 0 : defence.rules, effects2.rules, enemyLedger, (water == null ? void 0 : water.side) === "enemy" ? water : null, enemyFormation);
      const alliedHit = hit(attackPower(playerUnits, enemyUnits, target.campaign, effects2.bonuses, allyLedger, terrain2) * (1 + attackBonus), total(enemyUnits), playerHasEdge && !(defence == null ? void 0 : defence.rules.has("cancelEdge")), "ally", (defence == null ? void 0 : defence.bonuses.guard) || 0, (tactic == null ? void 0 : tactic.side) === "ally" ? tactic : null, effects2.rules, defence == null ? void 0 : defence.rules, allyLedger, (water == null ? void 0 : water.side) === "ally" ? water : null, formationId);
      const playersLost = enemyHit.loss;
      const enemiesLost = alliedHit.loss;
      playerUnits = afterLosses(playerUnits, playersLost);
      enemyUnits = afterLosses(enemyUnits, enemiesLost);
      rounds.push({
        player: total(playerUnits),
        enemy: total(enemyUnits),
        playersLost,
        enemiesLost,
        playerUnits,
        enemyUnits,
        ...target.veteran ? { enemyFormation } : {},
        ...water ? { water } : {},
        ...tactic ? { tactic } : {},
        effects: defence ? [...effects2.events, ...defence.events.map((e) => ({ ...e, side: "enemy" }))] : effects2.events,
        caps: effects2.caps,
        ...effects2.passives.length || (defence == null ? void 0 : defence.passives.length) ? { passives: [...effects2.passives, ...((defence == null ? void 0 : defence.passives) || []).map((entry) => ({ ...entry, side: "enemy" }))] } : {},
        ...target.practice ? { enemyCaps: (defence == null ? void 0 : defence.caps) || [] } : {},
        skill: (_c = effects2.events[0]) == null ? void 0 : _c.name,
        skillKind: (_d = effects2.events[0]) == null ? void 0 : _d.skillKind,
        hits: [alliedHit, enemyHit]
      });
    }
    const player = total(playerUnits);
    const enemy = total(enemyUnits);
    const margin = player * target.troops - enemy * total(army);
    const outcome = margin > 0 ? "win" : margin < 0 ? "loss" : "draw";
    return { rounds, player, enemy, outcome, army: { ...army }, enemyArmy, playerUnits };
  }
  function battleTimeline(report2) {
    var _a, _b;
    const opening = report2.rounds[0];
    const initialEnemy = (_b = (_a = report2.opponent) == null ? void 0 : _a.troops) != null ? _b : Number.isInteger(opening == null ? void 0 : opening.enemiesLost) ? opening.enemy + opening.enemiesLost : targets2[report2.targetId].troops;
    const first = {
      round: 0,
      kind: "start",
      player: report2.count,
      enemy: initialEnemy,
      playerUnits: report2.army,
      enemyUnits: report2.enemyArmy
    };
    const frames = [first];
    let { player, enemy, playerUnits, enemyUnits } = first;
    report2.rounds.forEach((round, index) => {
      var _a2, _b2;
      const turn = index + 1;
      const record = (kind, data2 = {}) => frames.push({ round: turn, kind, player, enemy, playerUnits, enemyUnits, ...data2 });
      if (round.effects) {
        for (const cast of round.effects) record("skill", { side: "ally", ...cast });
      } else if (round.skill) record("skill", { side: "ally", name: round.skill, skillKind: round.skillKind || null });
      const hits = round.hits || [{ side: "ally" }, { side: "enemy" }];
      for (const hit of hits) {
        const ally = hit.side === "ally";
        const difference = ally ? enemy - round.enemy : player - round.player;
        if (ally) {
          enemy = round.enemy;
          enemyUnits = round.enemyUnits;
        } else {
          player = round.player;
          playerUnits = round.playerUnits;
        }
        if (difference > 0) record("hit", { side: hit.side, ...round.enemyFormation ? { enemyFormation: round.enemyFormation } : {}, loss: difference, critical: hit.critical === true, extra: hit.extra || 0, ...((_a2 = round.water) == null ? void 0 : _a2.side) === hit.side ? { water: round.water } : {}, ...((_b2 = round.tactic) == null ? void 0 : _b2.side) === hit.side ? { tactic: round.tactic } : {} });
      }
      if (frames[frames.length - 1].round !== turn) record("round");
    });
    return frames;
  }
  function victoryLoot(target, pact) {
    return Object.fromEntries(Object.entries(target.loot).map(([id, amount]) => [id, id === "orders" || id === "elite" ? amount : Math.floor(amount * (1 + ((pact == null ? void 0 : pact.loot) || 0)))]));
  }
  function create(count2, formation, targetId, now, random, bonus = 0, army = spearRoster(count2), team = [], pact = null, target = targets2[targetId]) {
    const retry = ["chiying", "huochuan"].includes(target.veteran) ? { rolls: [], bonus, target: { ...target } } : null;
    const sample = retry ? () => {
      const value = random();
      retry.rolls.push(value);
      return value;
    } : random;
    const result = simulate(army, formation, target, sample, bonus, team, pact);
    const sailing = waterPlan(target, army, formation);
    const arrive = now + Math.round(target.march * ((sailing == null ? void 0 : sailing.travel) || 1) * (1 - (shudaoSites[targetId] ? 0 : (pact == null ? void 0 : pact.travel) || 0)));
    const battleEnd = arrive + (result.rounds.length + 1) * ROUND_MS;
    const loot = result.outcome === "win" ? victoryLoot(target, pact) : {};
    const strategy = {
      terrain: terrainFor(target),
      formation: { ally: formation, enemy: roundFormation(target, 1) },
      ally: activeEffects(team, army),
      enemy: activeEffects(target.opposition || [], result.enemyArmy)
    };
    if (result.outcome === "win" && (sailing == null ? void 0 : sailing.wood)) loot.wood += sailing.wood;
    return {
      ...retry ? { retry } : {},
      ...target.scouting ? { scouting: target.scouting } : {},
      ...result,
      strategy,
      targetId,
      formation,
      count: count2,
      team,
      commander: team[0] || null,
      alliance: alliance(team),
      pact,
      start: now,
      arrive,
      battleEnd,
      opponent: { name: target.enemy || target.name, formation: target.formation, troops: target.troops, ...target.opposition ? { team: target.opposition } : {} },
      end: battleEnd + (result.player ? RETURN_MS : 0),
      loot
    };
  }
  function progress(mission, now) {
    if (!mission) return null;
    const clamp = (value) => Math.min(1, Math.max(0, value));
    if (now < mission.arrive) return { phase: "march", fraction: clamp((now - mission.start) / (mission.arrive - mission.start)), seconds: Math.ceil((mission.arrive - now) / 1e3), round: 0 };
    if (mission.grid && !mission.outcome) return { phase: "fight", fraction: 1, round: mission.rounds.length, seconds: Math.max(0, Math.ceil((mission.battleEnd - now) / 1e3)) };
    if (now < mission.battleEnd) return { phase: "fight", fraction: 1, round: Math.floor((now - mission.arrive) / ROUND_MS) };
    if (now < mission.end) return { phase: "return", fraction: 1 - clamp((now - mission.battleEnd) / RETURN_MS), seconds: Math.ceil((mission.end - now) / 1e3), round: mission.rounds.length };
    return { phase: "done", fraction: 0, round: mission.rounds.length };
  }
  function reportTarget(report2) {
    if (report2.practice) return report2.practice;
    const base = targets2[report2.targetId];
    if (report2.wild) return { ...base, ...report2.wild, enemy: report2.opponent.name, formation: report2.opponent.formation, troops: report2.opponent.troops };
    if (!report2.convoy) return report2.opponent ? { ...base, enemy: report2.opponent.name, troops: report2.opponent.troops, formation: report2.opponent.formation } : base;
    return {
      ...base,
      land: null,
      kind: "护运委托",
      name: report2.convoy.name,
      enemy: report2.opponent.name,
      troops: report2.opponent.troops,
      formation: report2.opponent.formation
    };
  }
  const outcomes = { win: "胜利", loss: "失利", draw: "平局" };
  if (large) musterTargets(targets2, apportion);
  const battle = { large, apportion, reportTarget, roundFormation, formations: formations2, targets: targets2, landTypes, regions, mapBounds, overviewLabels, unitTypes, unitIds: unitIds2, total, spearRoster, defendingArmy, openingStrength, victoryLoot, create, progress, battleTimeline, outcomes, MIN_TROOPS, ROUND_MS };
  if (!large) globalThis.SanguoBattle = battle;
  return battle;
}
function initGame(storage = { read: readSave, write: writeSave }, publish = true, freshArmy = false) {
  const resources = {
    food: ["粮草", "wheat"],
    wood: ["木材", "wood"],
    stone: ["石料", "stone"],
    orders: ["普通券", "ticket"],
    elite: ["精英券", "ticket"],
    troops: ["兵力", "flag"]
  };
  const buildings = {
    town: { name: "主城", icon: "town", pos: [55, 48], desc: "统领各处设施。主城升级后，可扩建其他设施，并提高兵力上限。", costs: [{ wood: 75, stone: 55 }, { food: 125, wood: 170, stone: 125 }] },
    farm: { name: "农田", icon: "wheat", pos: [30, 70], desc: "农田自动耕作，成熟的粮草可手动收割。", costs: [{ wood: 45, stone: 25 }, { wood: 90, stone: 55 }], job: ["播种", "收割", "作物生长中", "food", 75, 7] },
    forest: { name: "林场", icon: "wood", pos: [27, 34], desc: "役夫自动伐木，手动收取木材后可用于扩建。", costs: [{ food: 45, stone: 25 }, { food: 85, stone: 55 }], job: ["派工伐木", "领取木材", "伐木中", "wood", 60, 6] },
    quarry: { name: "采石场", icon: "stone", pos: [80, 31], desc: "石匠自动采石，手动收取石料后可用于扩建。", costs: [{ food: 45, wood: 35 }, { food: 85, wood: 65 }], job: ["派工采石", "领取石料", "采石中", "stone", 45, 6] },
    camp: { name: "军营", icon: "flag", pos: [80, 69], desc: "消耗粮草和木材训练士兵，待训练完成后点兵入伍。", costs: [{ wood: 55, stone: 35 }, { wood: 110, stone: 75 }], job: ["训练士兵", "点兵入伍", "练兵中", "troops", 8, 8] }
  };
  const expansionFactors = [1.45, 2, 2.7, 3.5, 4.5, 5.7, 7];
  for (const building of Object.values(buildings)) {
    const base = building.costs[1];
    for (const factor of expansionFactors) {
      building.costs.push(Object.fromEntries(Object.entries(base).map(([id, price]) => [id, 5 * Math.round(price * factor / 5)])));
    }
  }
  const maxBuildingLevel = buildings.town.costs.length + 1;
  const heroes = officers;
  const tasks = [
    { name: "开垦屯田", description: "在农田完成一次收割", reward: "普通券 ×1", done: (s) => s.harvests >= 1 },
    { name: "扩建青川", description: "将主城升至 2 级", reward: "精英券 ×1", done: (s) => s.levels.town >= 2 },
    { name: "点兵成军", description: "军中累计入伍 16 名士兵", reward: "普通券 ×2", done: (s) => s.recruited >= 16 },
    { name: "城池初成", description: "将主城升至 3 级", reward: "精英券 ×2", done: (s) => s.levels.town >= 3 }
  ];
  const taskRewards = [["orders", 1], ["elite", 1], ["orders", 2], ["elite", 2]];
  const regionalEvents = {
    west: { name: "蜀道乡勇", title: "栈道还是乡勇", story: "山民愿为青川效力。可以出资修复栈道，也可以请乡勇轮值护送。", choices: {
      roads: { name: "共修栈道", description: "本战区去程时间缩短 30%。", cost: { wood: 45, stone: 30 }, effect: { travel: 0.3 } },
      patrol: { name: "请乡勇护军", description: "本战区每回合我方伤亡减少 10%。", cost: {}, effect: { guard: 0.1 } }
    } },
    central: { name: "荆州乡绅", title: "兴修水渠", story: "江陵旧渠淤塞。乡绅可以组织修渠，也可以推荐熟悉当地地势的教习。", choices: {
      canals: { name: "合力修渠", description: "本战区占领的粮田产出增加 50%。", cost: { wood: 45, stone: 25 }, effect: { foodYield: 0.5 } },
      instructors: { name: "延请教习", description: "武将在本战区每场战斗额外获得 8 战功。", cost: {}, effect: { xp: 8 } }
    } },
    east: { name: "江东船帮", title: "江上商路", story: "船帮愿提供渡船。若资助修整货船，也愿意帮军队运回更多物资。", choices: {
      cargo: { name: "整修货船", description: "本战区胜利所得粮草、木材和石料增加 25%。", cost: { food: 45, wood: 40 }, effect: { loot: 0.25 } },
      ferries: { name: "借舟渡江", description: "本战区去程时间缩短 25%。", cost: {}, effect: { travel: 0.25 } }
    } }
  };
  let combat2 = globalThis.SanguoBattle;
  let stored = null;
  const newGame = () => ({
    wallet: { food: 150, wood: 110, stone: 80, orders: 2, elite: 0, troops: 0 },
    levels: Object.fromEntries(Object.keys(buildings).map((id) => [id, 1])),
    economyVersion: 0,
    recruit: newRecruitment(clockNow()),
    jobs: {},
    owned: [],
    stations: {},
    draws: 0,
    harvests: 0,
    task: 0,
    lastDraw: null,
    preparation: null,
    preparationSerial: 0,
    crossing: null,
    mission: null,
    reports: [],
    recruited: 0,
    territory: {},
    campaign: {},
    units: combat2.spearRoster(0),
    heroProgress: {},
    guideDone: false,
    recoveryHiddenFor: null,
    eliteVictories: {},
    frontRegion: null,
    frontCollapsed: false,
    roadDay: -1,
    waterDays: {},
    roadGrain: 0,
    regionChoices: {},
    expeditionClaims: {},
    convoyTrips: 0,
    bridge: "quiet",
    ridgeCavalry: false,
    newsResolved: {},
    expeditionTeams: {},
    wings: [],
    posts: [],
    loadouts: {},
    fieldSerial: 0,
    log: "青川城已就绪。田林矿已自动开工，可先招将或征兵。"
  });
  let saveAvailable = true;
  function read() {
    var _a, _b, _c, _d, _e, _f;
    try {
      const raw = storage.read();
      stored = raw;
      const data2 = raw && JSON.parse(raw);
      if ((data2 == null ? void 0 : data2.wallet) && (data2 == null ? void 0 : data2.levels)) return {
        ...newGame(),
        ...data2,
        wallet: data2.recruit ? data2.wallet : { ...data2.wallet, orders: 0, elite: data2.wallet.orders || 0 },
        ridgeCavalry: (_b = data2.ridgeCavalry) != null ? _b : cavalryHeavy((_a = data2.reports) == null ? void 0 : _a.find((r) => {
          var _a2;
          return ((_a2 = r.convoy) == null ? void 0 : _a2.route) === "ridge";
        })),
        units: (_c = data2.units) != null ? _c : combat2.spearRoster(data2.wallet.troops),
        recruited: (_d = data2.recruited) != null ? _d : data2.wallet.troops,
        guideDone: (_f = data2.guideDone) != null ? _f : Boolean(((_e = data2.reports) == null ? void 0 : _e.length) || data2.task >= 3)
      };
    } catch {
      saveAvailable = false;
    }
    return newGame();
  }
  const state = read();
  if (!stored && freshArmy && saveAvailable) convertSave(state);
  const baseCosts = Object.values(buildings).map((b) => b.costs);
  const classicTask = tasks[2];
  const pactCosts = Object.values(regionalEvents).flatMap((r) => Object.values(r.choices).map((choice) => [choice, choice.cost]));
  let freight$1;
  function syncRules() {
    const large = state.armyVersion === 2;
    freight$1 = large ? { ...freight, min: 800, max: 1600 } : freight;
    if (combat2.large !== large) combat2 = initBattle(large);
    if (publish) globalThis.SanguoBattle = combat2;
    Object.values(buildings).forEach((b, i) => b.costs = large ? baseCosts[i].map(scaled) : baseCosts[i]);
    for (const [choice, cost] of pactCosts) choice.cost = large ? scaled(cost) : cost;
    tasks[2] = large ? { ...classicTask, description: "军中累计入伍 1600 名士兵", done: (s) => s.recruited >= 1600 } : classicTask;
  }
  syncRules();
  function mobilize() {
    if (!convertSave(state)) return "";
    syncRules();
    if (state.preparation) {
      const d = state.preparation;
      d.army = combat2.apportion(d.army, Math.min(combat2.total(d.army), commandLimit(d.team)));
    }
    persist();
    return "军制已更新，武将按等级独立领兵";
  }
  function persist() {
    try {
      const raw = JSON.stringify(state);
      storage.write(raw);
      stored = raw;
      saveAvailable = true;
    } catch {
      saveAvailable = false;
    }
  }
  function restore() {
    var _a;
    try {
      if (storage.read() === stored) return false;
      const next = read();
      if (!combat2.large && state.mission && !state.mission.grid && ((_a = next.mission) == null ? void 0 : _a.start) === state.mission.start) next.mission = state.mission;
      if (next.armyVersion !== state.armyVersion && publish) {
        location.reload();
        throw Error("军制已切换");
      }
      Object.assign(state, next);
      prepareProduction(Date.now());
      return true;
    } catch {
      return false;
    }
  }
  function prepareProduction(now) {
    const legacy = state.economyVersion !== 1;
    if (legacy) {
      for (const [id, since] of Object.entries(state.territory)) {
        const target = combat2.targets[id];
        if ((target == null ? void 0 : target.yield) && since <= now) {
          const elapsed = Math.min(storageBatches, (now - since) / 2e4);
          state.territory[id] = now - Math.floor(elapsed * supplyPeriod(target.level));
        }
      }
    }
    for (const id of resourceBuildings) {
      const job = state.jobs[id];
      if (!job) state.jobs[id] = beginBatch(jobSpec(id), now);
      else if (legacy && job.end <= now) state.jobs[id] = { ...beginBatch(jobSpec(id), now), batches: 1, bank: job.amount };
    }
    state.economyVersion = 1;
  }
  prepareProduction(Date.now());
  if (saveAvailable) persist();
  function troopCap(level = state.levels.town) {
    return combat2.large ? townRanks[level - 1] : level * 24;
  }
  function canAfford(cost) {
    return Object.entries(cost).every(([id, value]) => state.wallet[id] >= value);
  }
  function pay(cost) {
    for (const [id, value] of Object.entries(cost)) state.wallet[id] -= value;
  }
  function jobSpec(id, unitId = "spear", level = state.levels[id]) {
    var _a;
    const [, , , type, base, seconds] = buildings[id].job;
    const stationed = heroes[state.stations[id]];
    const unit = id === "camp" ? combat2.unitTypes[unitId] : null;
    const bonus = (stationed == null ? void 0 : stationed.bonus) || 0;
    if (unit && combat2.large) return level === state.levels.camp ? quote(unitId) : trainSpec(level, unitId, bonus);
    const amount = unit ? Math.floor(unit.batch * (1 + (level - 1) * 0.4) * (1 + bonus / 100)) : Math.floor(base * (100 + 40 * (level - 1)) * (100 + bonus) / 1e4);
    const cost = unit ? { ...unit.cost, food: unit.cost.food + 10 * (level - 1), wood: unit.cost.wood + 5 * (level - 1) } : {};
    if (combat2.large) return { type, amount: amount * 5, seconds: (seconds + 2 * (level - 1)) * 3, cost };
    return { type, amount, seconds: (_a = unit == null ? void 0 : unit.seconds) != null ? _a : seconds + 2 * (level - 1), cost };
  }
  function complete(message) {
    var _a;
    const rewards = [];
    while ((_a = tasks[state.task]) == null ? void 0 : _a.done(state)) {
      const [currency, count2] = taskRewards[state.task++];
      state.wallet[currency] += count2;
      rewards.push(resources[currency][0] + " +" + count2);
    }
    state.log = [message, ...rewards].join(" · ");
    persist();
    return state.log;
  }
  function production(id, now = Date.now()) {
    return inventory(state.jobs[id], jobSpec(id), now);
  }
  function checkpoint(id, now) {
    if (resourceBuildings.includes(id)) state.jobs[id] = production(id, now);
  }
  function work(id, now = Date.now(), unitId = "spear") {
    var _a, _b;
    if (!((_a = buildings[id]) == null ? void 0 : _a.job)) return "";
    const [start, collect] = buildings[id].job;
    if (resourceBuildings.includes(id)) {
      const stock = production(id, now);
      if (!stock.batches) return "";
      const delivered = id === "farm" ? state.roadGrain : 0;
      state.wallet[stock.type] += stock.bank + delivered;
      if (delivered) state.roadGrain = 0;
      if (id === "farm") state.harvests += stock.batches;
      dailyProgress("production", now, stock.batches);
      state.jobs[id] = stock.batches === storageBatches ? beginBatch(jobSpec(id), now) : { ...stock, bank: 0, batches: 0 };
      return complete(collect + " · " + stock.batches + " 批 · " + resources[stock.type][0] + " +" + stock.bank + (delivered ? " · 汉中护粮 +" + delivered : ""));
    }
    const job = state.jobs[id];
    if (job) {
      if (job.end > now) return "";
      const amount = Math.min(job.amount, troopCap() - state.wallet.troops);
      const unit = job.unit || "spear";
      state.wallet.troops += amount;
      state.units[unit] += amount;
      state.recruited += amount;
      dailyProgress("trained", now);
      delete state.jobs[id];
      if ((_b = state.reserves) == null ? void 0 : _b.length) state.jobs[id] = state.reserves.shift();
      return complete(collect + " · " + combat2.unitTypes[unit].name + " +" + amount);
    }
    if (!Object.hasOwn(combat2.unitTypes, unitId)) return "";
    const spec = jobSpec(id, unitId);
    return startTraining(unitId, spec, now);
  }
  function queued() {
    return [state.jobs.camp, ...state.reserves || []].filter(Boolean);
  }
  function freeBeds() {
    const ward = state.ward;
    const wounded = ward ? combat2.total(ward.heavy) + ward.light.reduce((n, j) => n + combat2.total(j.army), 0) : 0;
    return Math.max(0, troopCap() - state.wallet.troops - wounded - queued().reduce((n, j) => n + j.amount, 0));
  }
  function quote(unit, n, level = state.levels.camp) {
    var _a;
    if (!state.reports.length && combat2.large && state.recruited < 1e3 && n === void 0 && level === state.levels.camp) {
      const left = 1e3 - state.recruited - queued().reduce((sum2, j) => sum2 + j.amount, 0);
      if (left > 0) n = Math.min(500, left);
    }
    const spec = trainSpec(level, unit, ((_a = heroes[state.stations.camp]) == null ? void 0 : _a.bonus) || 0, n);
    if (!state.reports.length && state.recruited + queued().reduce((sum2, j) => sum2 + j.amount, 0) + spec.amount <= 1e3) {
      spec.seconds = Math.min(8, spec.seconds);
      spec.accelerated = true;
    }
    return spec;
  }
  function enqueue(unit, n, now = clockNow()) {
    var _a;
    if (!combat2.large || !combat2.unitIds.includes(unit) || !Number.isSafeInteger(n) || n <= 0 || n > freeBeds()) return "";
    const spec = quote(unit, n), jobs = queued();
    if (n > spec.limit || jobs.length >= spec.slots || !canAfford(spec.cost)) return "";
    pay(spec.cost);
    const end = Math.floor(Math.max(now, ((_a = jobs.at(-1)) == null ? void 0 : _a.end) || 0)) + 1e3 * spec.seconds;
    const job = { type: "troops", unit, amount: n, seconds: spec.seconds, end };
    if (state.jobs.camp) state.reserves.push(job);
    else state.jobs.camp = job;
    return complete(combat2.unitTypes[unit].name + " × " + n + " 已列入训练");
  }
  function restorePlan() {
    var _a;
    const goal = ((_a = state.preparation) == null ? void 0 : _a.army) || state.lastArmy;
    if (!goal || !combat2.large) return [];
    const pending = queued(), plan2 = [];
    for (const k of combat2.unitIds) {
      const rest = goal[k] - state.units[k] - state.ward.heavy[k] - state.ward.light.reduce((n, j) => n + j.army[k], 0) - pending.reduce((n, j) => n + (j.unit === k ? j.amount : 0), 0);
      if (rest > 0) plan2.push({ unit: k, amount: rest });
    }
    return plan2;
  }
  function refill(now = clockNow()) {
    let added = 0;
    for (const item of restorePlan()) {
      while (item.amount > 0) {
        const n = Math.min(item.amount, freeBeds(), quote(item.unit).limit);
        if (!enqueue(item.unit, n, now)) break;
        added += n;
        item.amount -= n;
      }
    }
    return added ? complete("按编队补征 " + added + " 人，已扣除在训与伤兵") : "";
  }
  function healCost() {
    const n = combat2.total(state.ward.heavy);
    return { food: Math.ceil(n * 0.3), wood: Math.ceil(n * 0.1) };
  }
  function heal() {
    if (!combat2.large || !combat2.total(state.ward.heavy) || !canAfford(healCost())) return "";
    pay(healCost());
    const n = combat2.total(state.ward.heavy);
    for (const k of combat2.unitIds) state.units[k] += state.ward.heavy[k];
    state.wallet.troops += n;
    state.ward.heavy = combat2.spearRoster(0);
    return complete("医馆治愈 " + n + " 人，已按原兵种归队");
  }
  function retrain(from, to, n) {
    var _a;
    if (!combat2.large || state.mission || ((_a = state.hunt) == null ? void 0 : _a.active) || from === to || ![from, to].every((k) => combat2.unitIds.includes(k)) || !Number.isSafeInteger(n) || n <= 0 || n > game.field.available()[from]) return "";
    const cost = quote(to, n).cost;
    if (!canAfford(cost)) return "";
    pay(cost);
    state.units[from] -= n;
    state.units[to] += n;
    return complete("改编 " + n + " 人为" + combat2.unitTypes[to].name);
  }
  function startTraining(unitId, spec, now) {
    if (combat2.large) return enqueue(unitId, Math.min(spec.amount, freeBeds()), now);
    if (state.jobs.camp || !canAfford(spec.cost)) return "";
    if (state.wallet.troops >= troopCap()) return "";
    pay(spec.cost);
    state.jobs.camp = {
      type: spec.type,
      amount: Math.min(spec.amount, troopCap() - state.wallet.troops),
      end: now + spec.seconds * 1e3,
      seconds: spec.seconds,
      unit: unitId
    };
    return complete(buildings.camp.job[0] + " · " + combat2.unitTypes[unitId].name + "已开始作业");
  }
  function upgrade(id, now = Date.now()) {
    var _a;
    const level = state.levels[id];
    const cost = (_a = buildings[id]) == null ? void 0 : _a.costs[level - 1];
    if (!cost || !canAfford(cost) || id !== "town" && level >= state.levels.town) return "";
    pay(cost);
    checkpoint(id, now);
    state.levels[id]++;
    return complete(buildings[id].name + "升至 " + (level + 1) + " 级");
  }
  function reconcile(now = clockNow()) {
    const gained = accrue(state.recruit, now);
    const changed = refreshDay(state.recruit, now);
    state.wallet.elite += gained;
    const recalled = game.field.releasePosts(now);
    const defense = game.field.defense.advance(now);
    const healed = recover(state, now) || recalled || defense;
    if (gained || changed || healed) persist();
    return Boolean(gained || changed || healed);
  }
  function dailyProgress(kind, now, count2 = 1) {
    refreshDay(state.recruit, now);
    const day = state.recruit.daily;
    if (kind === "production") day.production += count2;
    else day[kind] = true;
    if (day.production >= 2 && !day.paidProduction) {
      day.paidProduction = true;
      state.wallet.orders += 2;
    }
    if (day.trained && day.fought && !day.paidTraining) {
      day.paidTraining = true;
      state.wallet.elite++;
    }
  }
  function draw(pool = "normal", count2 = 1, random = Math.random) {
    reconcile();
    if (!["normal", "elite"].includes(pool) || ![1, 10].includes(count2)) return "";
    const key2 = pool === "normal" ? "orders" : "elite";
    if (state.wallet[key2] < count2) return "";
    state.wallet[key2] -= count2;
    const results = [];
    for (let i = 0; i < count2; i++) {
      const index = roll(state.recruit, pool, random);
      const duplicate = state.owned.includes(index);
      const result = { index, duplicate };
      if (duplicate) {
        const progress = heroRecord(index);
        result.shards = Math.min(shardsPerCopy, remainingShards(progress.stars, progress.shards));
        progress.shards += result.shards;
        state.heroProgress[index] = progress;
        const cloth = { 常备: 1, 精英: 4, 名将: 12 }[heroes[index].grade];
        result.cloth = cloth * (result.shards ? 1 : 2);
        state.wallet.food += combat2.large ? 450 : 45;
        state.recruit.cloth += result.cloth;
      } else state.owned.push(index);
      results.push(result);
    }
    state.recruit.results = results;
    state.lastDraw = results.at(-1);
    state.draws += count2;
    return complete(results.length === 1 ? heroes[state.lastDraw.index].name + (state.lastDraw.duplicate ? " · 重复转化" : "前来投效") : "十次招募完成");
  }
  function exchange(item, index, currency) {
    const r = state.recruit, hero = heroes[index];
    if (!["credit", "seals", "cloth"].includes(currency)) return "";
    if (item === "tickets" && currency === "credit" && r.credit >= 6) {
      r.credit -= 6;
      state.wallet.elite += 6;
      return complete("试玩兑换 · 精英券 +6");
    }
    if (item === "officer" && hero && !state.owned.includes(index)) {
      const cost = currency === "credit" ? 18 : currency === "seals" ? 120 : Infinity;
      if (r[currency] < cost) return "";
      r[currency] -= cost;
      state.owned.push(index);
      return complete(hero.name + "应邀入城");
    }
    if (item === "skin" && hero && state.owned.includes(index)) {
      const id = "skin-" + hero.asset;
      if (r.cosmetics.includes(id)) {
        r.equipped[id] = r.equipped[id] ? "" : "active";
        return complete("已切换武将配色");
      }
      const cost = currency === "credit" ? 12 : currency === "cloth" ? 90 : Infinity;
      if (r[currency] < cost) return "";
      r[currency] -= cost;
      r.cosmetics.push(id);
      r.equipped[id] = "active";
      return complete("已装备 · 金绶");
    }
    if (item === "flag" && hero && currency === "cloth") {
      const id = "flag-" + hero.faction;
      if (!r.cosmetics.includes(id)) {
        if (r.cloth < 30) return "";
        r.cloth -= 30;
        r.cosmetics.push(id);
      }
      r.equipped.banner = r.equipped.banner === hero.faction ? "" : hero.faction;
      return complete("已切换城池旗面");
    }
    return "";
  }
  const heroRecord = (index) => ({ level: 1, xp: 0, skill: 1, weapon: 0, stars: 1, shards: 0, ...state.heroProgress[index] });
  const expeditionSlots = 5;
  function orderedOfficers() {
    return [...state.owned].sort((a, b) => {
      const first = heroRecord(a), second = heroRecord(b);
      return second.level - first.level || second.stars - first.stars || second.xp - first.xp || a - b;
    });
  }
  function validExpeditionTeam(ids) {
    return Array.isArray(ids) && ids.length === 3 && new Set(ids).size === 3 && ids.every((id) => Number.isInteger(id) && state.owned.includes(id));
  }
  function expeditionTeams() {
    return Array.from({ length: expeditionSlots }, (_, slot) => {
      var _a;
      return (_a = state.expeditionTeams) == null ? void 0 : _a[slot];
    }).map((ids) => validExpeditionTeam(ids) ? ids.slice() : null);
  }
  function saveExpeditionTeam(slot, ids) {
    var _a;
    if (!Number.isInteger(slot) || slot < 0 || slot >= expeditionSlots || !(Array.isArray(ids) && (!ids.length || validExpeditionTeam(ids)))) return "";
    if (combat2.large && game.field.unitsOut().some((m) => m.slot === slot)) return "该队在外，归营后可改编";
    if (!state.expeditionTeams) state.expeditionTeams = {};
    if (((_a = state.expeditionTeams[slot]) == null ? void 0 : _a.join()) !== ids.join()) delete state.loadouts[slot];
    if (ids.length) state.expeditionTeams[slot] = ids.slice();
    else delete state.expeditionTeams[slot];
    persist();
    return "出征队伍 " + (slot + 1) + (ids.length ? "已保存" : "已清空");
  }
  function seatCapacity(level, seat) {
    if (combat2.large) return commandRanks[level - 1];
    return (seat ? 16 : 32) + (level - 1) * (seat ? 5 : 8);
  }
  function officerGrowth(index) {
    const record = heroRecord(index), level = record.level, hero = heroes[index];
    const nextSkill = hero.skills.find((skill) => skill.unlock > level);
    const current = seatCapacity(level, 0), deputy = seatCapacity(level, 1), step = development(index, "level");
    const threshold = step ? level * 20 : 0, missing = Math.max(0, threshold - record.xp);
    return {
      level,
      xp: record.xp,
      threshold,
      ready: !!step && !step.requirement,
      progress: step ? "战功 " + record.xp + " / " + threshold + " · " + (missing ? "还差 " + missing + " 战功" : "可晋级") : "已达 10 级",
      capacity: step ? "晋级后主将可领 " + current + " → " + seatCapacity(level + 1, 0) + " 人，副将可领 " + deputy + " → " + seatCapacity(level + 1, 1) + " 人" : "主将可领 " + current + " 人，副将可领 " + deputy + " 人",
      unlock: nextSkill ? nextSkill.unlock + " 级习得「" + nextSkill.name + "」" : "已习得全部等级技能"
    };
  }
  function commandGrowth(ids) {
    return ids.map((id, seat) => {
      const { level, xp } = heroRecord(id);
      if (level >= 10) return heroes[id].name + "已满级";
      const gain = seatCapacity(level + 1, seat) - seatCapacity(level, seat);
      return heroes[id].name + "升到 " + (level + 1) + " 级可多领 " + gain + " 人（" + (xp >= level * 20 ? "可晋级" : "还差 " + (level * 20 - xp) + " 战功") + "）";
    }).join("；");
  }
  function commandLimit(ids) {
    if (!ids.length) return combat2.large ? 1e3 : 16;
    return ids.reduce((n, id, seat) => n + seatCapacity(heroRecord(id).level, seat), 0);
  }
  function commandText(ids) {
    return (ids.length ? ids.map((id, i) => heroes[id].name + " Lv." + heroRecord(id).level + "（" + (i ? "副" : "主") + (combat2.large ? " " + seatCapacity(heroRecord(id).level, i) : "") + "）").join("、") : "守备队") + " · 可领 " + commandLimit(ids) + " 人";
  }
  function addExperience(index, amount) {
    const progress = heroRecord(index);
    progress.xp += amount;
    state.heroProgress[index] = progress;
  }
  function development(index, action) {
    const { level, xp, skill, weapon, stars, shards } = heroRecord(index);
    if (action === "star") {
      if (stars >= maxStars) return null;
      const need = starCosts[stars - 1];
      return { requirement: shards >= need ? "" : "还需 " + (need - shards) + " 枚专属碎片", cost: {}, need };
    }
    if (action === "level") return level >= 10 ? null : { requirement: xp >= level * 20 ? "" : "需要 " + level * 20 + " 战功", cost: {} };
    const price = combat2.large ? scaled : (v) => v;
    if (action === "skill") return skill >= 3 ? null : { requirement: level >= skill * 2 ? "" : "需要武将 " + skill * 2 + " 级", cost: price({ wood: 30 * skill, stone: 25 * skill }) };
    if (action === "forge") return weapon >= 3 ? null : { requirement: level >= (weapon === 0 ? 1 : weapon * 2) ? "" : "需要武将 " + weapon * 2 + " 级", cost: price({ wood: 30 + weapon * 30, stone: 25 + weapon * 25 }) };
    return null;
  }
  function develop(index, action) {
    if (!state.owned.includes(index)) return "";
    const step = development(index, action);
    if (!step || step.requirement || !canAfford(step.cost)) return "";
    pay(step.cost);
    const progress = heroRecord(index);
    const actions = {
      star: () => {
        progress.shards -= step.need;
        return "升至 " + ++progress.stars + " 星";
      },
      level: () => {
        progress.xp -= progress.level * 20;
        return "升至 " + ++progress.level + " 级";
      },
      skill: () => heroes[index].skills[0].name + "升至 " + ++progress.skill + " 级",
      forge: () => heroes[index].weapon + "锻造并装备至 " + ++progress.weapon + " 阶"
    };
    const result = actions[action]();
    state.heroProgress[index] = progress;
    return complete(heroes[index].name + " · " + result);
  }
  function commandProfile(index) {
    if (!state.owned.includes(index)) return null;
    const progress = heroRecord(index);
    const profile = officerProfile(index, progress, Boolean(state.recruit.equipped["skin-" + heroes[index].asset]));
    const relic2 = worn(state, index);
    if (relic2) profile.relic = { ...relic2 };
    return profile;
  }
  function station(index, now = Date.now()) {
    const hero = heroes[index];
    if (!hero || !state.owned.includes(index)) return "";
    checkpoint(hero.station, now);
    if (state.stations[hero.station] === index) {
      delete state.stations[hero.station];
      return complete(hero.name + "已离开" + buildings[hero.station].name);
    }
    state.stations[hero.station] = index;
    return complete(hero.name + "已派驻" + buildings[hero.station].name);
  }
  function controlled(region) {
    return Object.keys(state.territory).filter((id) => {
      var _a;
      return !region || ((_a = combat2.targets[id]) == null ? void 0 : _a.region) === region;
    }).length;
  }
  function regionalPact(region) {
    var _a;
    const choice = (_a = regionalEvents[region]) == null ? void 0 : _a.choices[state.regionChoices[region]];
    return choice ? { name: choice.name, ...choice.effect } : null;
  }
  function chooseRegionPact(region, choiceId) {
    if (!Object.hasOwn(regionalEvents, region)) return "";
    const event2 = regionalEvents[region];
    if (state.regionChoices[region] || !controlled(region) || !Object.hasOwn(event2.choices, choiceId)) return "";
    const choice = event2.choices[choiceId];
    if (!canAfford(choice.cost)) return "";
    pay(choice.cost);
    state.regionChoices[region] = choiceId;
    return complete(event2.name + " · " + choice.name + " · " + choice.description);
  }
  function journeySave(message) {
    if (message) {
      state.log = message;
      persist();
    }
    return message;
  }
  function startJourney(id, formation, army, team, now = clockNow()) {
    return journeySave(challenge(game, combat2, id, formation, army, team, now));
  }
  function journeyOrder(cmd, now = clockNow()) {
    return journeySave(orderJourney(game, cmd, now));
  }
  function wearRelic(id, key2) {
    return journeySave(equipRelic(game, id, key2));
  }
  function eastWeek(now = clockNow()) {
    return weeklyState(state, now);
  }
  function weeklyFight(week, id, formation, army, team, now = clockNow(), grid = false) {
    if (eastWeek(now).start !== week) return "本周战役已轮换，请重新选择关卡";
    return applyWeekly(runWeekly(game, combat2, id, formation, army, team, now, grid));
  }
  function weeklyGrid(week, id, formation, army, team, now = clockNow()) {
    return weeklyFight(week, id, formation, army, team, now, true);
  }
  function weeklyOrder(cmd, now = clockNow()) {
    const result = orderWeekly(game, cmd, now);
    return result ? applyWeekly(result) : "军令过期，请核对本周战役进度";
  }
  function applyWeekly(round) {
    if (round == null ? void 0 : round.battle) {
      persist();
      return "九宫 · " + round.battle.practice.name + " · 第 " + (round.battle.rounds.length + 1) + " 回合";
    }
    if (!round) return "请核对关卡、统兵上限与 48 人编制";
    const reward = Object.entries(round.reward);
    for (const [type, amount] of reward) state.wallet[type] += amount;
    const message = "周战役 · " + combat2.outcomes[round.report.outcome] + (reward.length ? " · 本周首胜 " + reward.map(([type, amount]) => resources[type][0] + " +" + amount).join("、") : "");
    state.log = message;
    persist();
    return message;
  }
  function expeditionGoals() {
    const lands2 = controlled();
    const pacts = Object.keys(state.regionChoices).length;
    const campaigns = Object.keys(state.campaign).length;
    const regions = Object.keys(combat2.regions).filter((region) => controlled(region) > 0).length;
    return [
      { id: "foothold", name: "站稳脚跟", steps: [["资源地", lands2, 3], ["地方约定", pacts, 1]], reward: { elite: 1, wood: 45 } },
      { id: "three-routes", name: "三路进军", steps: [["有占领地的战区", regions, 3], ["战役告捷", campaigns, 1]], reward: { elite: 2, food: 100 } },
      { id: "victory", name: "三线告捷", steps: [["战役告捷", campaigns, 3], ["地方约定", pacts, 3]], reward: { elite: 3, stone: 150 } }
    ].map((goal) => ({ ...goal, reward: combat2.large ? scaled(goal.reward) : goal.reward, ready: goal.steps.every(([, count2, need]) => count2 >= need), claimed: Boolean(state.expeditionClaims[goal.id]) }));
  }
  function claimExpedition(id) {
    const goal = expeditionGoals().find((item) => item.id === id);
    if (!(goal == null ? void 0 : goal.ready) || goal.claimed) return "";
    state.expeditionClaims[id] = true;
    const grant = Object.entries(goal.reward);
    for (const [resource, amount] of grant) state.wallet[resource] += amount;
    return complete(goal.name + " · " + grant.map(([resource, amount]) => resources[resource][0] + " +" + amount).join(" · "));
  }
  function supplyYield(target) {
    var _a;
    const foodBonus = target.land === "food" ? ((_a = regionalPact(target.region)) == null ? void 0 : _a.foodYield) || 0 : 0;
    return Math.floor(target.yield * (1 + foodBonus));
  }
  function frontPlan(now = Date.now()) {
    return frontierPlan(game, combat2, now);
  }
  function frontPreference(key2) {
    if (key2 === "hide" || key2 === "show") state.frontCollapsed = key2 === "hide";
    else if (Object.hasOwn(combat2.regions, key2)) state.frontRegion = key2;
    else return "";
    persist();
    return "进军面板已更新";
  }
  function crossingOrder(order) {
    const step = crossingBrief(state).step;
    if (step === "scout" && order === "scout") state.crossing = { route: null, cleared: false };
    else if (step === "choose" && Object.hasOwn(crossingRoutes, order)) state.crossing.route = order;
    else return "";
    persist();
    return order === "scout" ? "斥候回报已至" : "江东军令已定";
  }
  function campaignTarget(id) {
    return crossingTarget(state, id, combat2.targets[id]);
  }
  function militaryNews(scope, now = clockNow()) {
    const event2 = currentNews(state, scope, now);
    if (!combat2.large || !(event2 == null ? void 0 : event2.choices)) return event2;
    return { ...event2, choices: Object.fromEntries(Object.entries(event2.choices).map(([id, a]) => [id, { ...a, cost: scaled(a.cost), reward: scaled(a.reward) }])) };
  }
  function resolveNews(id, slot, choice, now = clockNow()) {
    const event2 = militaryNews("town", now);
    if (!event2 || event2.id !== id || event2.slot !== slot) return "军情已轮换，请查看最新消息";
    if (event2.resolved) return "本轮军情已处理";
    if (!Object.hasOwn(event2.choices, choice)) return "";
    const action = event2.choices[choice];
    if (!canAfford(action.cost)) return "仓库资源不足";
    pay(action.cost);
    for (const [key2, amount] of Object.entries(action.reward)) state.wallet[key2] += amount;
    state.newsResolved.town = slot;
    return complete(event2.title + " · " + action.label + " · " + Object.entries(action.reward).map(([key2, n]) => resources[key2][0] + " +" + n).join("、"));
  }
  function campaignLock(id, now = clockNow()) {
    const target = combat2.targets[id];
    if (target == null ? void 0 : target.news) {
      const event2 = militaryNews("field", now);
      if ((event2 == null ? void 0 : event2.target) !== id) return "该军情已结束，等待下次敌粮过境。";
      if (event2.resolved) return "本轮截粮已出征。";
    }
    if (target == null ? void 0 : target.road) {
      const gate = districts[target.region].gate;
      if (!state.campaign[gate]) return "先攻下" + combat2.targets[gate].name + "，方可调度本区军情。";
      return lastOrder(state, target.region) >= roadDay(now) ? "本区今日军令已用。" : "";
    }
    if (!(target == null ? void 0 : target.campaign)) return "";
    if (state.campaign[id]) return "该战役已告捷。";
    if (state.levels.town < gateRequirements.town || controlled(target.region) < gateRequirements.lands) return "需要 2 级主城，并占领本战区至少两块资源地。";
    return "";
  }
  function supply(now = Date.now(), claim = false) {
    const haul = {};
    for (const [id, since] of Object.entries(state.territory)) {
      const target = combat2.targets[id];
      if (!(target == null ? void 0 : target.yield)) continue;
      const period = supplyPeriod(target.level);
      const periods = Math.floor((now - since) / period);
      if (periods < 1) continue;
      const quantity = Math.min(storageBatches, periods) * supplyYield(target);
      haul[target.land] = (haul[target.land] || 0) + quantity;
      if (claim) state.territory[id] = periods >= storageBatches ? now : since + periods * period;
    }
    const freight2 = crossingFreight(state.crossing, now, claim);
    if (freight2) haul.food = (haul.food || 0) + freight2;
    return haul;
  }
  function collectSupply(now = Date.now()) {
    const haul = Object.entries(supply(now, true));
    if (!haul.length) return "";
    for (const [id, quantity] of haul) state.wallet[id] += quantity;
    return complete("领取领地产出 · " + haul.map(([id, quantity]) => resources[id][0] + " +" + quantity).join(" · "));
  }
  function guideStep(now = Date.now()) {
    return firstMarch(game, combat2, now);
  }
  function guideAct(expected, now = Date.now(), random = Math.random) {
    const step = guideStep(now);
    if (!step || step.waiting || expected !== step.code) return "";
    if (expected === "recruit") return draw("normal", 1, random);
    if (expected === "dispatch") return deploy("bandits", "wedge", step.total, now, random, step.army, step.team);
    const [action, id] = expected.split("-");
    if (action === "gather") return work(id, now);
    if (action === "train" || action === "collect") return work("camp", now, id);
    return "";
  }
  function finishGuide() {
    if (state.guideDone) return;
    state.guideDone = true;
    persist();
    return "首战指引已结束";
  }
  function showRecovery(visible2) {
    var _a, _b;
    const report2 = state.reports[0];
    state.recoveryHiddenFor = visible2 ? null : (_b = (_a = report2 == null ? void 0 : report2.start) != null ? _a : report2 == null ? void 0 : report2.end) != null ? _b : 0;
    persist();
  }
  function cavalryHeavy(report2) {
    var _a;
    return Boolean((report2 == null ? void 0 : report2.count) && ((_a = report2.army) == null ? void 0 : _a.horse) * 2 >= report2.count);
  }
  function scoutRoute(id) {
    const route2 = convoyRoute(id, state.bridge, state.ridgeCavalry);
    if (route2 && combat2.large) {
      route2.troops *= 100;
      route2.loot = scaled(route2.loot);
      if (route2.defenders) route2.defenders = combat2.apportion(route2.defenders, route2.troops);
    }
    return route2 ? { ...route2, battlefield: siteBattlefield("convoy-" + id) } : null;
  }
  function convoyUnlocked() {
    return state.levels.town >= 2 && Object.hasOwn(state.territory, convoySite);
  }
  function chooseBridge(choice) {
    if (state.bridge !== "pending" || !["repair", "detour"].includes(choice)) return "";
    if (choice === "repair") {
      if (state.wallet.wood < 25) return "";
      state.wallet.wood -= 25;
    }
    state.bridge = choice;
    return complete(choice === "repair" ? "木桥已修复 · 下次沿谷去程 12 秒" : "山民领路 · 下次沿谷仅有 6 名守军");
  }
  function startConvoy(routeId, formation, count2, now = Date.now(), random = Math.random, army = combat2.spearRoster(count2), commanderId = null) {
    const route2 = scoutRoute(routeId);
    if (!route2 || !convoyUnlocked() || state.wallet.food < freight$1.deposit || count2 < freight$1.min || count2 > freight$1.max) return "";
    return dispatch(convoySite, formation, count2, now, random, army, commanderId, route2);
  }
  function deploy(targetId, formation, count2, now = Date.now(), random = Math.random, army = combat2.spearRoster(count2), commanderId = null, order = null) {
    return dispatch(targetId, formation, count2, now, random, army, commanderId, null, order);
  }
  function savePreparation(formation, weights, preferred) {
    if (!Object.hasOwn(combat2.formations, formation) || !weights || !Array.isArray(preferred) || preferred.length > 3 || combat2.unitIds.some((k) => !Number.isSafeInteger(weights[k]) || weights[k] < 0 || weights[k] > 15e3) || !combat2.total(weights)) return "";
    const team = selectPreparationTeam(game, preferred), count2 = Math.min(commandLimit(team), troopCap());
    state.preparation = { id: ++state.preparationSerial, target: "huochuan", weights: Object.fromEntries(combat2.unitIds.map((k) => [k, weights[k]])), formation, team, army: plannedArmy(combat2, weights, count2) };
    persist();
    return "横江备战草案已保存";
  }
  function choosePreparationTeam(id, slot) {
    const d = state.preparation, team = expeditionTeams()[slot];
    if (!d || d.id !== id || !team) return "";
    const count2 = Math.min(combat2.total(d.army), commandLimit(team), troopCap());
    d.team = team;
    d.expeditionSlot = slot;
    if (count2 !== combat2.total(d.army)) d.army = plannedArmy(combat2, d.weights, count2);
    d.id = ++state.preparationSerial;
    persist();
    return "横江备战已改用队伍 " + (slot + 1);
  }
  function assignedPreparationTeam() {
    const d = state.preparation, saved = expeditionTeams()[d == null ? void 0 : d.expeditionSlot];
    return Boolean(saved && d.team.every((id, i) => id === saved[i]) && d.team.length === 3);
  }
  function adjustPreparation(id, action) {
    const d = state.preparation;
    if (!d || d.id !== id) return "";
    if (action === "discard") {
      state.preparation = null;
      persist();
      return "已撤下横江草案";
    }
    if (action !== "stock") return "";
    const next = availableArmy(combat2, d, game.field.available());
    if (!next) return "现兵不足以组成该打法的队伍";
    d.army = next;
    d.id = ++state.preparationSerial;
    persist();
    return "已按现兵重配，请核对后出征";
  }
  function preparationBatch(unit) {
    const d = state.preparation;
    if (!d || !Object.hasOwn(combat2.unitTypes, unit)) return null;
    const spec = jobSpec("camp", unit);
    const amount = Math.min(spec.amount, d.army[unit] - game.field.available()[unit], freeBeds());
    if (amount <= 0) return null;
    if (combat2.large) return quote(unit, amount);
    const portion = amount / spec.amount;
    return { ...spec, amount, seconds: Math.max(1, Math.ceil(spec.seconds * portion)), cost: Object.fromEntries(Object.entries(spec.cost).map(([k, v]) => [k, Math.ceil(v * portion)])) };
  }
  function trainPreparation(id, unit, now = Date.now()) {
    var _a;
    if (((_a = state.preparation) == null ? void 0 : _a.id) !== id || state.jobs.camp) return "";
    const spec = preparationBatch(unit);
    return spec ? startTraining(unit, spec, now) : "";
  }
  function collectPreparation(id, end, now = Date.now()) {
    const job = state.jobs.camp;
    if (!state.preparation || state.preparation.id !== id || !job || job.end !== end || job.end > now) return "";
    return work("camp", now, job.unit);
  }
  function confirmPreparation(id, now = Date.now(), random = Math.random) {
    const d = state.preparation;
    if (!d || d.id !== id || !preparationStatus(game, combat2).ready) return "";
    return dispatch(d.target, d.formation, combat2.total(d.army), now, random, d.army, d.team, null, null, id);
  }
  function marchGrid(targetId, formation, army, ids, order, now = clockNow()) {
    if (!Object.hasOwn(combat2.targets, targetId) || !acceptsGrid(combat2.targets[targetId]) || !army || !validExpeditionTeam(ids) || !expeditionTeams().some((t) => t && t.every((id, i) => id === ids[i]))) return "";
    return dispatch(targetId, formation, combat2.total(army), now, null, army, ids, null, order, null, true);
  }
  function issueGrid(command2, now = clockNow()) {
    const m = game.field.attacks().find((order) => order.start === (command2 == null ? void 0 : command2.start));
    if (!resolveGrid(m, command2, now)) return "";
    persist();
    return m.outcome ? "战局已定，等待归营" : "第 " + m.rounds.length + " 回合已记录";
  }
  function dispatch(targetId, formation, count2, now, random, army, commanderId, route2, order = null, preparedId = null, grid = false) {
    var _a;
    if (!Object.hasOwn(combat2.targets, targetId) || combat2.targets[targetId].archived || campaignLock(targetId, now) || !Object.hasOwn(combat2.formations, formation) || !Number.isInteger(count2) || count2 < combat2.MIN_TROOPS || count2 > state.wallet.troops) return "";
    if (combat2.total(army) !== count2 || combat2.unitIds.some((id) => !Number.isInteger(army[id]) || army[id] < 0 || army[id] > state.units[id])) return "";
    const ids = Array.isArray(commanderId) ? commanderId : commanderId === null ? [] : [commanderId];
    if (ids.length > 3 || new Set(ids).size !== ids.length || ids.some((id) => !state.owned.includes(id))) return "";
    const block = game.field.orderBlock(targetId, ids, army);
    if (block) return combat2.large ? block : "";
    if (combat2.large) now = Math.max(Math.floor(now), ...game.field.attacks().map((m) => m.start + 1));
    if (Object.hasOwn(shudaoSites, targetId)) {
      const blocked = departureBlock(targetId, personalSlots(state), now, shudaoSites[targetId].march);
      if (blocked) return blocked;
    }
    const site = campaignTarget(targetId);
    if (site.road === "relief" && !ids.length) return "";
    if (count2 > commandLimit(ids)) return "";
    const team = ids.map(commandProfile);
    const commander = team[0];
    const guards = game.field.coverage(targetId, now);
    const bonus = Object.keys(state.campaign).length * 0.05 + guards.percent / 100, pact = regionalPact(site.region), target = route2 || orderedTarget(site, order);
    const ration = combat2.large && !route2 ? marchFood(count2, site) : 0;
    if (state.wallet.food < ration) return "行粮不足，需 " + ration + " 粮草，请先收割农田";
    const next = grid ? campaignGrid(combat2, targetId, target, formation, army, team, now, bonus, pact) : combat2.create(count2, formation, targetId, now, random, bonus, army, team, pact, target);
    if (state.mission) state.wings.push(state.mission);
    state.mission = next;
    game.field.register(next, ids, target, bonus, guards, route2);
    if (combat2.large && !route2) {
      state.wallet.food -= ration;
      state.mission.ration = ration;
      state.mission.strength = assigned(team, count2);
      state.lastArmy = { ...army };
    }
    if (site.news) {
      const event2 = militaryNews("field", now);
      state.mission.news = { id: event2.id, slot: event2.slot };
      state.newsResolved.field = event2.slot;
    }
    const chapter = crossingBrief(state);
    if (chapter.target === targetId) state.mission.crossing = { route: state.crossing.route, stage: chapter.step };
    if (preparedId !== null && ((_a = state.preparation) == null ? void 0 : _a.id) === preparedId) state.preparation = null;
    if (site.veteran === "sanying") state.mission.order = orderedTarget(site, order).order;
    if (site.road) {
      if (site.region === "west") state.roadDay = roadDay(now);
      else state.waterDays[site.region] = roadDay(now);
      state.mission.road = roadReceipt(site, army, state.mission.outcome === "win", formation);
    }
    if (route2) {
      const mission = state.mission;
      state.wallet.food -= freight$1.deposit;
      const refund = returnedGrain(mission.outcome);
      mission.convoy = { id: "shudao-" + ++state.convoyTrips, route: route2.id, name: route2.name, effect: route2.effect, deposit: freight$1.deposit, refund };
      mission.loot.food = refund;
      if (route2.effect) state.bridge = "spent";
      return complete(route2.name + " · 押粮 " + freight$1.deposit + "，护卫 " + count2 + " 人已出发");
    }
    return complete(((commander == null ? void 0 : commander.name) || "青川城") + "率 " + count2 + " 名士兵，正前往" + combat2.targets[targetId].name);
  }
  function settleBattle(now = Date.now()) {
    const orders = game.field.attacks();
    let auto = false;
    for (const m of orders) {
      if (m.grid && !m.outcome && now >= m.battleEnd && resolveGrid(m, null, now, true)) auto = true;
    }
    const due = orders.filter((m) => m.outcome && now >= m.end).sort((a, b) => a.end - b.end || a.start - b.start);
    if (!due.length) {
      if (auto) persist();
      return "";
    }
    const pending = orders.filter((m) => !due.includes(m));
    state.mission = pending.shift() || null;
    state.wings = pending;
    return complete(due.map((m) => settleOne(m, now)).join(" ／ "));
  }
  function settleOne(mission, now) {
    var _a, _b, _c, _d, _e, _f;
    delete mission.supportPlan;
    const forces = [mission, ...[mission.aid, mission.flank].filter((r) => r == null ? void 0 : r.joinedRound)];
    const losses = forces.reduce((n, r) => n + r.count - r.player, 0);
    if (mission.army) {
      for (const id of combat2.unitIds) {
        for (const r of forces) state.units[id] -= r.army[id] - r.playerUnits[id];
      }
    } else state.units.spear -= losses;
    const target = combat2.targets[mission.targetId];
    let conquest = "";
    if (!mission.defense && !mission.convoy && mission.outcome === "win" && target.yield && !Object.hasOwn(state.territory, mission.targetId)) {
      state.territory[mission.targetId] = mission.end;
      mission.conquest = "已占领";
      conquest = " · 资源地已占领";
    }
    if (!mission.convoy && mission.outcome === "win" && target.campaign) {
      state.campaign[mission.targetId] = true;
      mission.conquest = "战区告捷";
      conquest = " · 全军攻击 +5%";
    }
    if (target.firstTickets && mission.outcome === "win" && !state.eliteVictories[mission.targetId]) {
      state.eliteVictories[mission.targetId] = true;
      mission.loot.elite = (mission.loot.elite || 0) + target.firstTickets;
      mission.conquest = target.veteran === "sanying" ? "首胜 · 濡须破阵" : "精英首胜";
      conquest += " · " + mission.conquest;
    }
    if (((_a = mission.crossing) == null ? void 0 : _a.stage) === "final" && mission.outcome === "win" && ((_b = state.crossing) == null ? void 0 : _b.route) === mission.crossing.route && !state.crossing.cleared) {
      state.crossing.cleared = true;
      state.crossing.collected = mission.end;
      conquest += " · 横江粮船恢复通航";
    }
    state.wallet.troops -= losses;
    const kind = mission.targetId === "rival" ? "pk" : target.campaign ? "siege" : target.elite || mission.targetId === "shu-pass" ? "elite" : mission.targetId === "bandits" || target.level === 1 ? "newbie" : "ordinary";
    for (const r of forces) casualties(state, r, kind, mission.end);
    if (mission.road) {
      state.roadGrain += mission.road.grain;
      conquest += " · " + roadResult(mission);
    }
    if (mission.commander) {
      const base = (mission.outcome === "win" ? 22 : 10) + (target.level || 0) * 3 + (target.campaign ? 10 : 0) + (((_c = mission.pact) == null ? void 0 : _c.xp) || 0);
      const team = ((_d = mission.team) == null ? void 0 : _d.length) ? mission.team : [mission.commander];
      const kills = forces.reduce((n, r) => n + (r.kills || 0), 0);
      let remaining2 = base;
      const credit = (force, list, points) => {
        force.awards = list.map((h, i) => {
          var _a2;
          return { index: h.index, name: h.name, xp: (i ? Math.floor(points / 2) : points) + (((_a2 = mission.road) == null ? void 0 : _a2.merit) || 0) };
        });
        force.xp = force.awards[0].xp;
        for (const h of force.awards) addExperience(h.index, h.xp);
      };
      for (const r of forces.slice(1)) {
        const points = Math.round(base * (0.5 / forces.length + 0.5 * (kills ? r.kills / kills : 1 / forces.length)));
        credit(r, r.team, points);
        remaining2 -= points;
      }
      credit(mission, team, remaining2);
    }
    if (mission.defense) conquest = " · " + game.field.defense.restore(mission, now);
    for (const [id, amount] of Object.entries(mission.loot)) state.wallet[id] += amount;
    if (((_e = mission.convoy) == null ? void 0 : _e.route) === "ridge") state.ridgeCavalry = cavalryHeavy(mission);
    if (mission.convoy && mission.outcome === "win" && state.bridge === "quiet") {
      state.bridge = "pending";
      conquest += " · 山雨断栈，请至汉中驿站议事";
    }
    dailyProgress("fought", now);
    state.reports = [mission, ...state.reports].slice(0, 12);
    if (mission.defense) return target.name + conquest + " · " + forces.map((r) => "队伍 " + (r.slot + 1) + " 损 " + (r.count - r.player) + " 人").join(" ／ ") + " · 战报已存档";
    const relief2 = forces[1];
    return (mission.slot >= 0 ? "队伍 " + (mission.slot + 1) + " · " : "") + (((_f = mission.convoy) == null ? void 0 : _f.name) || target.name) + " · " + combat2.outcomes[mission.outcome] + " · " + (relief2 ? "主力归营 " + mission.player + " · 援军归营 " + relief2.player + " 人" : mission.player ? "归营 " + mission.player + " 人" : "队伍已全军覆没") + conquest + (mission.commander ? " · " + mission.commander.name + "战功 +" + mission.xp : "") + (relief2 ? " · " + relief2.team[0].name + "战功 +" + relief2.xp : "") + " · 战报已存档";
  }
  const game = { get freight() {
    return freight$1;
  }, syncRules, mobilize, freeBeds, quote, enqueue, heal, healCost, refill, retrain, restorePlan, marchFood, startJourney, journeyOrder, wearRelic, marchGrid, issueGrid, weeklyGrid, weeklyOrder, orderedOfficers, expeditionTeams, saveExpeditionTeam, choosePreparationTeam, assignedPreparationTeam, militaryNews, resolveNews, eastWeek, weeklyFight, officerGrowth, commandGrowth, campaignTarget, crossingOrder, collectPreparation, savePreparation, adjustPreparation, confirmPreparation, trainPreparation, preparationBatch, commandLimit, commandText, production, supplyPeriod, scoutRoute, convoyUnlocked, startConvoy, chooseBridge, restore, clockNow, exchange, reconcile, probabilities, alliance, resources, buildings, maxBuildingLevel, heroes, tasks, state, canAfford, jobSpec, troopCap, work, upgrade, draw, station, heroRecord, development, develop, commandProfile, guideStep, guideAct, finishGuide, showRecovery, deploy, settleBattle, controlled, regionalEvents, regionalPact, chooseRegionPact, frontPreference, frontPlan, expeditionGoals, claimExpedition, campaignLock, supplyYield, supply, collectSupply, get saveAvailable() {
    return saveAvailable;
  } };
  game.field = fieldCommand(game, () => combat2, complete);
  for (const op of ["issueField", "defendPost", "recallPost", "saveLoadout"]) game[op] = game.field[op];
  if (publish) globalThis.Sanguo = game;
  return game;
}
const minute = 6e4;
const zones = {
  west: { name: "蜀郡外围", home: [104.1, 30.7], anchors: [[103.5, 31.9], [104.1, 31.4], [105, 31.6], [106, 32.1], [106.8, 32.8], [107.1, 33]] },
  central: { name: "荆襄渡口", home: [112.2, 30.4], anchors: [[110.8, 30.9], [111.5, 31.3], [112.1, 31.7], [112.3, 32.1], [112.6, 32.6], [112.5, 33]] },
  east: { name: "淮南要道", home: [117.3, 31.8], anchors: [[115.8, 30.1], [116.6, 30.6], [117.3, 31], [117.8, 31.4], [118.3, 31.7], [118.8, 32.1]] }
};
const kinds = {
  raider: { name: "掠粮流寇", tier: "common", formation: "crane", terrain: "food", hp: 6, cooldown: 15 * minute },
  brigand: { name: "劫道山贼", tier: "common", formation: "wedge", terrain: "wood", hp: 8, cooldown: 18 * minute },
  rebel: { name: "黄巾余部", tier: "elite", formation: "square", terrain: "stone", hp: 16, cooldown: 30 * minute },
  vanguard: { name: "关隘叛军", tier: "elite", formation: "wedge", terrain: "wood", hp: 20, cooldown: 35 * minute },
  chief: { name: "黑山首领", tier: "boss", formation: "square", terrain: "stone", hp: 72, cooldown: 90 * minute }
};
function pointPool(zone) {
  const anchors = zones[zone].anchors, points = [];
  for (let i = 1; i < anchors.length; i++) for (let j = 0; j < 16; j++) {
    const t = j / 16, a = anchors[i - 1], b = anchors[i];
    points.push({ geo: a.map((n, k) => Number((n + (b[k] - n) * t).toFixed(3))), weight: j % 4 === 0 ? 3 : 1 });
  }
  return points;
}
function distance(a, b) {
  return Math.hypot((b[0] - a[0]) * 0.84, b[1] - a[1]);
}
function locate(w, n, random) {
  const other = w.nodes.filter((v) => v !== n && v.zone === n.zone && v.geo);
  const candidates = pointPool(n.zone).filter((p) => other.every((v) => distance(v.geo, p.geo) > 0.32));
  let ticket = random() * candidates.reduce((s, p) => s + p.weight, 0);
  return (candidates.find((p) => (ticket -= p.weight) < 0) || candidates[0]).geo;
}
function spawn(w, n, at, random) {
  n.geo = locate(w, n, random);
  n.generation++;
  n.status = "idle";
  n.born = at;
  n.due = 0;
  n.paidDamage = 0;
  delete n.rally;
  n.hp = w.version === 2 ? { raider: 800, brigand: 2e3, rebel: 5500, vanguard: 12e3, chief: 4e4 }[n.kind] : kinds[n.kind].hp;
  n.max = n.hp;
  n.owner = null;
  n.contributions = {};
  n.deadline = 0;
}
function newWorld(now, random, version = 1) {
  const w = { version, nodes: [], marches: {}, mail: {}, daily: {}, serial: 0, events: [] };
  const slots = { west: ["raider", "brigand", "rebel"], central: ["raider", "rebel", "vanguard"], east: ["brigand", "vanguard", "chief"] };
  for (const [zone, list] of Object.entries(slots)) for (const kind of list) {
    const n = { id: zone + "-" + kind, zone, kind, generation: 0, large: w.version === 2 };
    w.nodes.push(n);
    spawn(w, n, now, random);
    if (kind === "chief") {
      n.status = "cooldown";
      n.due = now + 5 * minute;
    }
  }
  return w;
}
function retire(w, n, at) {
  const k = kinds[n.kind], depleted = w.nodes.every((v) => v === n || v.zone !== n.zone || v.status === "cooldown");
  const reinforced = depleted && at - n.born < 3 * minute && k.tier !== "boss";
  n.status = "cooldown";
  n.due = at + Math.round(k.cooldown * (reinforced ? 0.5 : 1));
  n.owner = null;
  n.deadline = 0;
  n.contributions = {};
  if (reinforced) event(w, at, n, "援军正在集结，本区补充时间减半");
}
function event(w, at, n, text) {
  w.events.push({ at, zone: n.zone, node: n.id, text });
  if (w.events.length > 60) w.events.shift();
}
const visible = (h, n, now) => {
  var _a, _b;
  return n.zone === "west" || (((_b = (_a = h == null ? void 0 : h.scouts) == null ? void 0 : _a[n.zone]) == null ? void 0 : _b.until) || 0) > now && h.scouts[n.zone].ready <= now;
};
const origin = zones.west.home;
const formations = ["wedge", "square", "crane"];
const unitIds = ["spear", "horse", "bow", "engineer"];
const count = (a) => unitIds.reduce((s, k) => s + a[k], 0);
const approaches = { west: [], central: [[106.5, 29.6], [109.5, 31]], east: [[106.5, 29.6], [110.8, 30.8], [114.3, 30.6]] };
const lengthOf = (path) => path.slice(1).reduce((s, p, i) => s + distance(path[i], p), 0);
function divide(path, fraction) {
  let remaining2 = lengthOf(path) * Math.max(0, Math.min(1, fraction));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], length = distance(a, b);
    if (remaining2 <= length || i === path.length - 1) {
      const p = a.map((v, k) => v + (b[k] - v) * Math.min(1, remaining2 / (length || 1)));
      return { point: p, before: [...path.slice(0, i), p], after: [p, ...path.slice(i)] };
    }
    remaining2 -= length;
  }
}
function road(node) {
  const anchors = zones[node.zone].anchors;
  let closest = 1, error = Infinity;
  for (let i = 1; i < anchors.length; i++) {
    const detour = distance(anchors[i - 1], node.geo) + distance(node.geo, anchors[i]) - distance(anchors[i - 1], anchors[i]);
    if (detour < error) {
      error = detour;
      closest = i;
    }
  }
  return [origin, ...approaches[node.zone], ...anchors.slice(0, closest), node.geo];
}
function route(node, army) {
  const path = road(node), length = lengthOf(path), size = count(army);
  const speed = 0.8 + 0.7 * army.horse / Math.max(1, size);
  return {
    from: origin,
    to: node.geo,
    path,
    distance: Math.round(length * 100),
    cost: Math.ceil(node.large ? size * (0.02 + length * 3e-3) : 3 + length * 0.9 + size * 0.18),
    travel: Math.ceil((5 + length * 1.5) / speed) * 1e3
  };
}
function position(m, now) {
  const t = Math.min(1, Math.max(0, (now - m.start) / Math.max(1, m.arrive - m.start)));
  return divide(m.path || [m.from, m.to], t).point;
}
function plan(node, army, now, opponent) {
  const r = route(node, army);
  if (!opponent || opponent.phase !== "march") return r;
  for (let dt = 2e3; now + dt < opponent.arrive; dt += 500) {
    const cut = divide(opponent.path, (now + dt - opponent.start) / (opponent.arrive - opponent.start));
    if (distance(opponent.from, origin) > 0.01) break;
    const length = lengthOf(cut.before), fraction = length / Math.max(0.01, lengthOf(r.path));
    if (r.travel * fraction <= dt) return { ...r, to: cut.point, path: cut.before, onward: cut.after, travel: dt, distance: Math.round(length * 100) };
  }
  return r;
}
function validParty(game, army, form, ids) {
  return army && Object.keys(army).length === 4 && unitIds.every((k) => Number.isInteger(army[k]) && army[k] >= 0 && army[k] <= game.state.units[k]) && count(army) >= (game.state.armyVersion === 2 ? 300 : 6) && formations.includes(form) && Array.isArray(ids) && ids.length <= 3 && new Set(ids).size === ids.length && ids.every((i) => Number.isInteger(i) && game.state.owned.includes(i));
}
function send(w, who, mail) {
  (w.mail[who] || (w.mail[who] = [])).push(mail);
}
function rarityRate(w, who, at) {
  const day = Math.floor((at + 480 * minute) / (1440 * minute));
  const last = w.daily[who], record = last && last.day === day ? last : { day, wins: 0 };
  w.daily[who] = record;
  return record.wins++ < 3 ? 1 : 0.25;
}
function commonReward(town2, size, large = false) {
  if (large) {
    const reward = scaled(commonReward(town2, size / 150));
    reward.recruits *= 50;
    return reward;
  }
  const over = town2 >= 5 || size > 18;
  return { food: over ? 6 : 32, wood: over ? 3 : 18, recruits: over ? 0 : 2, xp: over ? 2 : 10 };
}
function victory(w, m, n, at, tier) {
  if (tier === "common") return commonReward(m.town, m.initialCount, n.large);
  const rate = rarityRate(w, m.who, at);
  const factor = n.large ? 10 : 1;
  return { wood: Math.floor(70 * factor * rate), stone: Math.floor(55 * factor * rate), iron: Math.max(1, Math.floor(4 * rate)), xp: Math.floor(24 * rate) };
}
function elitePayout(w, n, at) {
  const entries = Object.entries(n.contributions), total = entries.reduce((s, [, e]) => s + e.damage, n.paidDamage || 0);
  for (const [who, e] of entries) {
    const full = victory(w, { ...e, who }, n, at, "elite");
    const reward = Object.fromEntries(Object.entries(full).map(([k, v]) => [k, Math.max(1, Math.floor(v * e.damage / total))]));
    send(w, who, { text: kinds[n.kind].name + "平定 · 贡献 " + e.damage + " / " + total, team: e.team, reward });
  }
}
function bossPayout(w, n, last, at) {
  const entries = Object.entries(n.contributions), sum2 = entries.reduce((s, [, v]) => s + v.damage, n.paidDamage || 0);
  for (const [who, v] of entries) {
    const share = v.damage / sum2, rate = rarityRate(w, who, at), tail = who === last;
    send(w, who, {
      text: "黑山首领 · 贡献 " + v.damage + " / " + sum2 + (tail ? " · 尾刀" : ""),
      team: v.team,
      reward: {
        food: n.large ? 120 : 12,
        wood: Math.floor((n.large ? 1800 : 180) * share * rate),
        stone: Math.floor((n.large ? 1200 : 120) * share * rate),
        tokens: Math.max(1, Math.floor(6 * share * rate)) + (tail ? 1 : 0),
        xp: Math.floor((10 + 60 * share + (tail ? 10 : 0)) * rate)
      }
    });
  }
}
function huntState(s) {
  return s.hunt || (s.hunt = { active: null, iron: 0, tokens: 0, history: [], scouts: {} });
}
function deliver(w, who, game) {
  var _a, _b, _c;
  const mail = w.mail[who];
  if (!(mail == null ? void 0 : mail.length)) return false;
  const s = game.state, h = huntState(s);
  for (const letter of mail) {
    const r = { ...letter.reward };
    if (!((_a = letter.team) == null ? void 0 : _a.length)) delete r.xp;
    if (letter.done && h.reservations) delete h.reservations[letter.done];
    if (letter.done && h.active === letter.done) h.active = Object.keys(h.reservations || {})[0] || null;
    if (letter.losses) for (const [k, v] of Object.entries(letter.losses)) {
      s.units[k] -= v;
      s.wallet.troops -= v;
    }
    for (const key2 of ["food", "wood", "stone"]) s.wallet[key2] += r[key2] || 0;
    if (s.armyVersion === 2 && ((_b = letter.reports) == null ? void 0 : _b.length)) s.lastArmy = { ...letter.reports[0].army };
    if (s.armyVersion === 2) for (const report2 of letter.reports || []) {
      casualties(s, report2, report2.duel ? "pk" : report2.encounter === "elite" ? "elite" : "ordinary", report2.end);
    }
    const recruits = Math.min(r.recruits || 0, s.armyVersion === 2 ? game.freeBeds() : Math.max(0, game.troopCap() - s.wallet.troops));
    s.units.spear += recruits;
    s.wallet.troops += recruits;
    h.iron += r.iron || 0;
    h.tokens += r.tokens || 0;
    if (r.xp) for (const hero of letter.team || []) {
      const p = game.heroRecord(hero.index);
      p.xp += r.xp;
      s.heroProgress[hero.index] = p;
    }
    if ((_c = letter.reports) == null ? void 0 : _c.length) {
      const duels = letter.reports.filter((report2) => report2.duel).length;
      letter.reports.forEach((report2, i) => {
        var _a2;
        const amount = (report2.duel ? 12 : 0) + (i === letter.reports.length - 1 ? Math.max(0, (r.xp || 0) - 12 * duels) : 0);
        if (amount && ((_a2 = letter.team) == null ? void 0 : _a2.length)) report2.awards = letter.team.map((h2) => ({ index: h2.index, name: h2.name, xp: amount }));
      });
      s.reports = [...letter.reports.slice().reverse(), ...s.reports].slice(0, 12);
    }
    h.history.unshift({ text: letter.text, reward: { ...r, recruits }, losses: letter.losses });
    h.history = h.history.slice(0, 18);
  }
  delete w.mail[who];
  return true;
}
const invitations = (w) => Object.values(w.marches).filter((m) => m.phase === "invite");
const findInvitation = (w, code) => invitations(w).find((m) => m.code === code);
function releaseInvitation(w, m, text) {
  send(w, m.who, { done: m.id, text, reward: { food: m.cost }, team: [] });
  delete w.marches[m.id];
}
function canAssemble(w, n) {
  return n.status === "idle" && n.hp >= 2 && !n.owner && !n.rally && !Object.values(w.marches).some((m) => m.node === n.id && !["invite", "return"].includes(m.phase));
}
function reserve(w, m, now, random) {
  let number = Math.floor(random() * 9e5);
  while (findInvitation(w, String(1e5 + number))) number = (number + 1) % 9e5;
  Object.assign(m, { code: String(1e5 + number), phase: "invite", due: now + 5 * minute });
  return "约战码 " + m.code + " · 好友应约后同时出发";
}
function launchPair(w, n, host, guest2, now) {
  for (const [m, peer] of [[host, guest2], [guest2, host]]) {
    const r = plan(n, m.army, now);
    Object.assign(m, r, { peer: peer.id, leader: host.id, phase: "march", start: now, arrive: now + r.travel, landing: now + r.travel, due: now + r.travel });
  }
  n.rally = host.id;
  n.owner = host.id;
  n.status = "locked";
  if (kinds[n.kind].tier === "boss" && !n.deadline) n.deadline = now + 12 * minute;
  for (const other of invitations(w).filter((m) => m.node === n.id)) releaseInvitation(w, other, "另一支联军已应约，退还行粮");
  event(w, now, n, "第 " + host.no + "、" + guest2.no + " 路军相约合击");
}
function rallyView(w, who, h, now) {
  const candidate = w.marches[h == null ? void 0 : h.active], own = (candidate == null ? void 0 : candidate.leader) || (candidate == null ? void 0 : candidate.phase) === "invite" ? candidate : null, host = (own == null ? void 0 : own.leader) ? w.marches[own.leader] : (own == null ? void 0 : own.phase) === "invite" ? own : w.marches[h == null ? void 0 : h.invitation];
  if (!host || host.phase !== "invite" && !(own == null ? void 0 : own.leader)) return null;
  const parties = [host, w.marches[host.peer]].filter(Boolean).map((m) => {
    var _a;
    return {
      no: m.no,
      mine: m.who === who,
      commander: ((_a = m.team[0]) == null ? void 0 : _a.name) || "守备队",
      size: m.initialCount,
      phase: m.phase,
      travel: m.fullTravel,
      landing: m.landing || 0,
      due: m.due
    };
  });
  return {
    code: host.code,
    node: host.node,
    generation: host.generation,
    waiting: host.phase === "invite",
    expires: host.phase === "invite" ? host.due : 0,
    host: host.who === who,
    member: parties.some((p) => p.mine),
    parties
  };
}
function fightPair(w, n, first, at, random, report2, retreat2, targetOf2) {
  const host = w.marches[first.leader], guest2 = w.marches[host.peer], parties = [host, guest2], tier = kinds[n.kind].tier;
  const pool = Math.min(n.hp, tier === "boss" ? n.large ? 2e4 : 32 : n.hp), before = n.hp;
  const fronts = [Math.ceil(pool / 2), Math.floor(pool / 2)];
  const results = parties.map((m, i) => {
    const r = report2(m, targetOf2(n, fronts[i]), at, random);
    m.reports.push(r);
    return { report: r, damage: fronts[i] - r.enemy };
  });
  const total = results.reduce((s, r) => s + r.damage, 0);
  n.hp -= total;
  n.paidDamage = (n.paidDamage || 0) + total;
  const rows2 = parties.map((m, i) => {
    var _a;
    const { damage, report: r } = results[i];
    let reward = {};
    if (damage) {
      const full = tier === "boss" ? { wood: n.large ? 1800 : 180, stone: n.large ? 1200 : 120, tokens: 6, xp: 60 } : victory(w, m, n, at, tier);
      const rate = tier === "boss" ? rarityRate(w, m.who, at) : 1;
      for (const [k, v] of Object.entries(full)) {
        if (k === "recruits" || k === "xp" && !m.team.length) continue;
        const share = Math.floor(v * damage * rate / n.max);
        if (share) reward[k] = share;
      }
      if (tier === "boss" && !n.hp && i === (results[1].damage ? 1 : 0)) reward.tokens = (reward.tokens || 0) + 1;
    }
    r.loot = Object.fromEntries(Object.entries(reward).filter(([k]) => ["food", "wood", "stone"].includes(k)));
    return { no: m.no, commander: ((_a = m.team[0]) == null ? void 0 : _a.name) || "守备队", count: m.initialCount, damage, loss: m.initialCount - count(m.army), reward };
  });
  for (const [i, m] of parties.entries()) {
    results[i].report.joint = { id: host.id, name: kinds[n.kind].name, before, after: n.hp, rows: rows2, self: m.no };
    retreat2(w, m, at, "双军合报 · " + kinds[n.kind].name + " · 击退 " + total + " 人", rows2[i].reward);
  }
  delete n.rally;
  n.owner = null;
  n.status = "idle";
  if (!n.hp) {
    if (tier === "boss") bossPayout(w, n, null, at);
    if (tier === "elite") elitePayout(w, n, at);
    retire(w, n, at);
  }
  event(w, at, n, "两路合击，守军 " + before + " → " + n.hp);
}
const combat = () => globalThis.SanguoBattle;
const byId = (world, id) => world.nodes.find((n) => n.id === id);
const targetOf = (node, hp = node.hp) => ({ ...kinds[node.kind], enemy: kinds[node.kind].name, troops: hp, loot: {}, march: 0 });
const lost = (start, end) => Object.fromEntries(unitIds.map((k) => [k, start[k] - end[k]]));
const compensation = (m) => ({ food: Math.floor(m.cost / 2), xp: m.reports.length ? 3 : 0 });
function retreat(w, m, at, text, reward = {}, from = m.to) {
  const n = byId(w, m.node);
  if (n.owner === m.id) {
    n.owner = null;
    if (n.status !== "cooldown") n.status = "idle";
  }
  Object.assign(m, { phase: "return", path: [from, zones.west.home], from, to: zones.west.home, start: at, arrive: at + 3500, due: at + 3500, text, reward });
}
function report(m, target, at, random) {
  let battle;
  if (m.grid && !target.opposition) {
    battle = campaignGrid(combat(), "bandits", target, m.formation, m.army, m.team, at, m.bonus, null);
    if (!resolveGrid(battle, { start: at, round: 1, finish: true }, at)) throw Error("野战军令未完成");
  } else battle = combat().create(count(m.army), m.formation, "bandits", at, random, m.bonus, { ...m.army }, m.team, null, target);
  battle.slot = m.slot;
  battle.encounter = target.tier;
  battle.wild = { name: target.name, kind: target.kind || "野外遭遇", terrain: target.terrain };
  m.army = { ...battle.playerUnits };
  return battle;
}
function begin(w, m, n, at) {
  if (n.status === "cooldown" || n.generation !== m.generation) return retreat(w, m, at, "目标已被清除，部队折返", compensation(m));
  const tier = kinds[n.kind].tier;
  if (tier !== "boss" && n.owner && n.owner !== m.id && !(tier === "elite" && m.intent === "assist"))
    return retreat(w, m, at, "友军或对手先到，退还部分行粮", compensation(m));
  m.phase = "prepare";
  m.due = at + 4e3;
  if (tier !== "boss" && !n.owner) n.owner = m.id;
  if (tier === "boss" && !n.deadline) n.deadline = at + 12 * minute;
  if (n.status === "idle") n.status = "locked";
  event(w, at, n, "第 " + m.no + " 路军抵达，准备接战");
}
function duel(w, m, def, n, at, random) {
  var _a, _b;
  const site = {
    name: "截击第 " + def.no + " 路军",
    enemy: ((_a = def.team[0]) == null ? void 0 : _a.name) || "敌方军阵",
    troops: count(def.army),
    formation: def.formation,
    defenders: def.army,
    opposition: def.team,
    enemyBonus: def.bonus,
    loot: {},
    march: 0
  };
  const fight2 = report(m, site, at, random);
  fight2.duel = true;
  m.reports.push(fight2);
  const reverse = (event2) => ({ ...event2, side: event2.side === "enemy" ? "ally" : "enemy" });
  const rounds = fight2.rounds.map((r) => ({
    ...r,
    player: r.enemy,
    enemy: r.player,
    playerUnits: r.enemyUnits,
    enemyUnits: r.playerUnits,
    playersLost: r.enemiesLost,
    enemiesLost: r.playersLost,
    effects: r.effects.map(reverse),
    hits: r.hits.map(reverse),
    caps: []
  }));
  def.reports.push({
    ...fight2,
    slot: def.slot,
    formation: def.formation,
    commander: def.team[0] || null,
    team: def.team,
    alliance: alliance(def.team),
    wild: { name: "迎击第 " + m.no + " 路军", kind: "野外截击" },
    opponent: { name: ((_b = m.team[0]) == null ? void 0 : _b.name) || "截击军阵", formation: m.formation, troops: fight2.count, team: m.team },
    army: fight2.enemyArmy,
    enemyArmy: fight2.army,
    count: site.troops,
    player: fight2.enemy,
    enemy: fight2.player,
    outcome: { win: "loss", draw: "draw", loss: "win" }[fight2.outcome],
    playerUnits: rounds[rounds.length - 1].playerUnits,
    rounds
  });
  def.army = { ...fight2.rounds[fight2.rounds.length - 1].enemyUnits };
  const winner = fight2.outcome === "win" && count(m.army) > 0;
  event(w, at, n, "第 " + m.no + " 路军截击第 " + def.no + " 路军，" + (winner ? "截击成功" : "未能夺取归属"));
  if (winner || !count(def.army)) retreat(w, def, at, "遭遇截击，余部归营", compensation(def), m.to);
  if (!winner) return retreat(w, m, at, "截击失利，余部归营", compensation(m));
  m.intent = "attack";
  m.opponent = null;
  const remaining2 = distance(m.to, n.geo);
  if (remaining2 > 0.01) {
    const path = m.onward || [m.to, n.geo], travel = Math.max(1e3, Math.round(m.fullTravel * lengthOf(path) / Math.max(0.01, m.fullLength)));
    Object.assign(m, { phase: "march", path, from: m.to, to: n.geo, start: at, arrive: at + travel, due: at + travel });
  } else begin(w, m, n, at);
}
function resolveWild(w, m, n, at, random) {
  if (n.generation !== m.generation || n.status === "cooldown") return retreat(w, m, at, "其他部队已清除此处", compensation(m));
  const tier = kinds[n.kind].tier;
  const hp = tier === "boss" ? Math.min(n.large ? 1e4 : 16, n.hp) : n.hp;
  const battle = report(m, targetOf(n, hp), at, random);
  m.reports.push(battle);
  const damage = hp - battle.enemy;
  n.hp -= damage;
  if (damage) {
    const entry = n.contributions[m.who] || (n.contributions[m.who] = { damage: 0, team: m.team, town: m.town, initialCount: m.initialCount });
    entry.damage += damage;
  }
  event(w, at, n, "第 " + m.no + " 路军击退 " + damage + " 人，守军剩余 " + n.hp);
  let reward = n.hp ? compensation(m) : {};
  if (!n.hp) {
    if (tier === "boss") bossPayout(w, n, m.who, at);
    else if (tier === "common") {
      reward = victory(w, m, n, at, tier);
      if (n.paidDamage) for (const k of Object.keys(reward)) reward[k] = Math.floor(reward[k] * (n.max - n.paidDamage) / n.max);
    } else elitePayout(w, n, at);
    retire(w, n, at);
  }
  battle.loot = Object.fromEntries(["food", "wood", "stone"].filter((k) => reward[k]).map((k) => [k, reward[k]]));
  retreat(w, m, at, kinds[n.kind].name + " · 击退 " + damage + " · " + (n.hp ? "守军尚余 " + n.hp : "营地已清除"), reward);
}
function tickMarch(w, m, at, random) {
  var _a;
  const n = byId(w, m.node);
  if (m.phase === "invite") return releaseInvitation(w, m, "约战到期，已退还预留行粮");
  if (m.leader && m.phase !== "return") {
    if (m.phase === "march") {
      m.phase = "rallyWait";
      m.due = Math.max(m.landing, w.marches[m.peer].landing) + 4e3;
      return;
    }
    return fightPair(w, n, m, at, random, report, retreat, targetOf);
  }
  if (m.phase === "return") {
    send(w, m.who, { done: m.id, text: m.text, reward: { ...m.reward, xp: (((_a = m.reward) == null ? void 0 : _a.xp) || 0) + m.reports.filter((r) => r.duel).length * 12 }, team: m.team, losses: lost(m.initial, m.army), reports: m.reports });
    delete w.marches[m.id];
    return;
  }
  if (n.status === "cooldown" || n.generation !== m.generation) return retreat(w, m, at, "目标已清除，部队折返", compensation(m));
  if (m.phase === "march") {
    if (m.intent === "intercept") {
      const other = w.marches[m.opponent];
      if (!other || other.phase === "return" || distance(m.to, other.phase === "march" ? position(other, at) : other.to) > 0.12) return retreat(w, m, at, "未能追上对方，退还部分行粮", compensation(m));
      return duel(w, m, other, n, at, random);
    }
    return begin(w, m, n, at);
  }
  if (m.phase === "prepare") {
    m.phase = "fight";
    m.due = at + 5e3;
    n.status = "fight";
    return;
  }
  resolveWild(w, m, n, at, random);
}
function advance(w, now, random) {
  let changed = false;
  for (; ; ) {
    let next = null, at = Infinity;
    for (const n of w.nodes) {
      const due = n.status === "cooldown" ? n.due : n.deadline;
      if (due && due <= now && due < at) {
        next = n;
        at = due;
      }
    }
    for (const m of Object.values(w.marches)) {
      if (m.due <= now && (m.due < at || m.due === at && (next == null ? void 0 : next.phase) && m.no < next.no)) {
        next = m;
        at = m.due;
      }
    }
    if (!next) return changed;
    changed = true;
    if (next.phase) tickMarch(w, next, at, random);
    else if (next.status === "cooldown") {
      spawn(w, next, at, random);
      event(w, at, next, kinds[next.kind].name + "现身");
    } else {
      for (const [who, c] of Object.entries(next.contributions)) send(w, who, { text: "首领撤离 · 参与补给", team: c.team, reward: { food: 8, xp: 5 } });
      retire(w, next, at);
      event(w, at, next, "首领撤离");
    }
    for (const n of w.nodes) {
      for (const m of Object.values(w.marches)) {
        if (m.phase === "invite" && m.node === n.id && (n.generation !== m.generation || n.status === "cooldown")) releaseInvitation(w, m, "目标已清除，约战解散并退还行粮");
      }
      if (n.status === "cooldown" || n.rally) continue;
      const engaged = Object.values(w.marches).filter((m) => m.node === n.id && ["prepare", "fight"].includes(m.phase));
      n.status = engaged.some((m) => m.phase === "fight") ? "fight" : engaged.length ? "locked" : "idle";
      if (kinds[n.kind].tier !== "boss" && !n.owner && engaged.length) n.owner = engaged[0].id;
    }
  }
}
function sight(h, n, now, w, who) {
  const invite = w.marches[h == null ? void 0 : h.invitation];
  return (invite == null ? void 0 : invite.phase) === "invite" && invite.node === n.id && invite.generation === n.generation || visible(h, n, now) || Object.values(w.marches).some((m) => m.who === who && m.node === n.id);
}
function nearby(a, b, p) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return distance([a[0] + dx * t, a[1] + dy * t], p) < 0.65;
}
function preview(w, h, who, n, army, now, opponent) {
  const other = opponent && w.marches[opponent];
  const r = plan(n, army, now, (other == null ? void 0 : other.node) === n.id && other.who !== who && other.phase !== "return" ? other : null);
  return { ...r, risks: w.nodes.filter((v) => v !== n && v.status !== "cooldown" && kinds[v.kind].tier !== "common" && sight(h, v, now, w, who) && r.path.slice(1).some((p, i) => nearby(r.path[i], p, v.geo))).map((v) => kinds[v.kind].name) };
}
function worldCommand(w, who, game, op, args, now, random = Math.random) {
  var _a;
  const s = game.state, h = huntState(s);
  if (op === "wildScout") {
    const zone = args[0];
    if (!["central", "east"].includes(zone)) return "该区已有视野";
    if (((_a = h.scouts[zone]) == null ? void 0 : _a.until) > now) return "斥候已在该区活动";
    h.scouts[zone] = { ready: now + 5e3, until: now + 15 * minute };
    return "斥候已出发，5 秒后回报";
  }
  if (op === "wildTrade") {
    const iron = args[0] === "iron", key3 = iron ? "iron" : "tokens", amount = iron ? 4 : 3;
    if (h[key3] < amount) return "材料不足";
    h[key3] -= amount;
    if (iron) s.wallet.stone += 100;
    else s.wallet.elite += 1;
    return iron ? "用 4 锻铁换得 100 石料" : "用 3 首领信物换得 1 精英券";
  }
  if (op === "wildLocate" || op === "wildCancel") {
    const host2 = findInvitation(w, args[0]);
    if (!host2) return "约战码已失效或已应约";
    if (op === "wildLocate") {
      if (s.armyVersion === 2 ? Object.values(h.reservations || {}).some((p) => p.rally) : h.active || s.mission) return "已有部队在外";
      h.invitation = host2.id;
      return "已找到约战，可核对目标并编队";
    }
    if (host2.who !== who) return "只能撤回自己的约战";
    releaseInvitation(w, host2, "已撤回约战，退还行粮");
    deliver(w, who, game);
    return "已撤回约战";
  }
  const rally = op === "wildInvite" || op === "wildJoin";
  const [id, generation, army, form, ids] = args, n = byId(w, id);
  const grid = args[op === "wildInvite" ? 5 : op === "wildJoin" ? 6 : 7] === "grid";
  const intent = op === "wildInvite" ? void 0 : args[5], opponent = rally ? void 0 : args[6];
  if (grid && (ids == null ? void 0 : ids.length) !== 3) return "九宫野战需要三名武将";
  const host = op === "wildJoin" && findInvitation(w, intent);
  if (op === "wildJoin" && (!host || host.id !== h.invitation || host.node !== id || host.generation !== generation || host.who === who)) return "约战已变，请重新核对约战码";
  if (!n || n.generation !== generation || n.status === "cooldown" || !sight(h, n, now, w, who)) return "军情已变，请重新侦察";
  if (s.armyVersion === 2) {
    const reserved = Object.values(h.reservations || {});
    if (reserved.some((p) => p.node === id)) return "已派队讨伐此营，请改选目标";
    if (rally && reserved.some((p) => p.rally)) return "已有约战，请先完成该约战";
    const reason = game.field.orderBlock(id, ids, army);
    if (reason) return reason;
  } else if (h.active || s.mission) return "已有部队在外";
  if (!validParty(game, army, form, ids)) return "请核对编队，至少需要 " + (n.large ? 300 : 6) + " 名士兵";
  if (count(army) > game.commandLimit(ids)) return "超过统兵上限，" + game.commandText(ids);
  if (n.rally) return "该营已由双军接战";
  if (rally && !canAssemble(w, n)) return "该营已有来军或余敌不足两人，请另选目标";
  const tier = kinds[n.kind].tier, other = w.marches[opponent];
  if (intent === "intercept" && (tier !== "elite" || !other || other.leader || other.phase === "invite" || other.who === who || other.node !== id || other.generation !== generation || other.phase === "return")) return "没有可截击的精锐争夺部队";
  if (intent === "assist" && tier !== "elite") return "该目标无法协攻";
  if (intent === "attack" && n.owner) return "目标已被锁定，可选择协攻或截击";
  const r = preview(w, h, who, n, army, now, intent === "intercept" ? opponent : null);
  if (s.wallet.food < r.cost) return "行粮不足";
  if (host && n.deadline && n.deadline <= now + Math.max(r.travel, host.fullTravel) + 4e3) return "首领即将撤离，来不及合击";
  const no = ++w.serial, key2 = "m" + no, full = plan(n, army, now);
  w.marches[key2] = {
    id: key2,
    no,
    who,
    grid,
    node: id,
    generation,
    phase: "march",
    intent,
    opponent,
    army: { ...army },
    initial: { ...army },
    initialCount: count(army),
    team: ids.map(game.commandProfile),
    town: s.levels.town,
    formation: form,
    bonus: Object.keys(s.campaign).length * 0.05,
    reports: [],
    ...r,
    start: now,
    arrive: now + r.travel,
    due: now + r.travel,
    fullTravel: full.travel,
    fullLength: lengthOf(full.path)
  };
  s.wallet.food -= r.cost;
  if (s.armyVersion === 2) {
    const slot = game.field.slotFor(ids);
    if (!h.reservations) h.reservations = {};
    h.reservations[key2] = { slot, kind: "wild", node: id, name: kinds[n.kind].name, rally, army: { ...army }, count: count(army), team: ids.map((index) => ({ index })), formation: form };
    game.field.remember(slot, form, army);
    w.marches[key2].slot = slot;
  }
  if (!h.active || rally) h.active = key2;
  if (op === "wildInvite") return reserve(w, w.marches[key2], now, random);
  if (host) {
    launchPair(w, n, host, w.marches[key2], now);
    delete h.invitation;
    return "双军已出发，先到的一队将等候友军";
  }
  return "第 " + no + " 路军出发，行粮 −" + r.cost;
}
function worldView(w, who, game, now, army, opponent) {
  var _a;
  const h = game.state.hunt, view = [];
  for (const n of w.nodes) {
    if (!sight(h, n, now, w, who)) continue;
    const k = kinds[n.kind], engaged = Object.values(w.marches).filter((m) => m.node === n.id && ["prepare", "fight"].includes(m.phase));
    view.push({
      id: n.id,
      zone: n.zone,
      generation: n.generation,
      kind: n.kind,
      name: k.name,
      tier: k.tier,
      formation: k.formation,
      terrain: k.terrain,
      geo: n.geo,
      hp: n.hp,
      max: n.max,
      status: n.status,
      until: n.status === "cooldown" ? n.due : engaged.length ? Math.min(...engaged.map((m) => m.due)) : 0,
      owner: n.owner,
      canRally: canAssemble(w, n),
      defenders: combat().defendingArmy(targetOf(n, k.tier === "boss" ? Math.min(n.large ? 1e4 : 16, n.hp) : n.hp)),
      preview: preview(w, h, who, n, army, now, opponent),
      reward: k.tier === "common" ? commonReward(game.state.levels.town, count(army), n.large) : null,
      contribution: ((_a = n.contributions[who]) == null ? void 0 : _a.damage) || 0,
      deadline: n.deadline
    });
  }
  const boss = w.nodes.find((n) => n.kind === "chief");
  const marches = Object.values(w.marches).filter((m) => m.phase !== "invite" && view.some((n) => n.id === m.node)).map((m) => ({
    id: m.id,
    node: m.node,
    mine: m.who === who,
    no: m.no,
    slot: m.who === who ? m.slot : void 0,
    phase: m.phase,
    path: m.path,
    from: m.from,
    to: m.to,
    start: m.start,
    arrive: m.arrive,
    due: m.due,
    geo: m.phase === "march" || m.phase === "return" ? position(m, now) : m.to
  }));
  const news = boss.status !== "cooldown" ? "黑山首领现身淮南" : boss.due - now <= 5 * minute ? "淮南异动 · 首领将于 " + Math.ceil((boss.due - now) / 1e3) + " 秒后现身" : "";
  const day = Math.floor((now + 480 * minute) / (1440 * minute)), daily = w.daily[who];
  return {
    now,
    news,
    rally: rallyView(w, who, h),
    fullRewards: Math.max(0, 3 - ((daily == null ? void 0 : daily.day) === day ? daily.wins : 0)),
    nodes: view,
    marches,
    scouts: (h == null ? void 0 : h.scouts) || {},
    zones: Object.entries(zones).map(([id, z]) => ({ id, name: z.name, home: z.home, visible: id === "west" || visible(h, { zone: id }, now) })),
    events: w.events.filter((e) => view.some((n) => n.id === e.node)).slice(-8).reverse()
  };
}
initBattle();
function openGame(state, freshArmy = false) {
  return initGame({ read: () => state ? JSON.stringify(state) : null, write: () => {
  } }, false, freshArmy);
}
function command(game, op, args, random, now = Date.now()) {
  switch (op) {
    case "saveLoadout":
      return game.saveLoadout(...args);
    case "issueField":
      return game.issueField(...args, now);
    case "defendPost":
      return game.defendPost(args[0], now);
    case "recallPost":
      return game.recallPost(args[0], now);
    case "mobilize":
    case "heal":
    case "retrain":
      return game[op](...args);
    case "enqueue":
      return game.enqueue(args[0], args[1], now);
    case "refill":
      return game.refill(now);
    case "wearRelic":
      return game.wearRelic(...args);
    case "journeyOrder":
    case "startJourney":
      return game[op](...args, now);
    case "marchGrid":
      return game.marchGrid(...args, now);
    case "issueGrid":
      return game.issueGrid(args[0], now);
    case "resolveNews":
      return game.resolveNews(...args, now);
    case "guideAct":
      return game.guideAct(args[0], now, random);
    case "weeklyFight":
    case "weeklyGrid":
    case "weeklyOrder":
      return game[op](...args, now);
    case "draw":
      return game.draw(args[0], args[1], random);
    case "exchange":
      return game.exchange(...args);
    case "savePreparation":
    case "adjustPreparation":
    case "saveExpeditionTeam":
    case "choosePreparationTeam":
      return game[op](...args);
    case "confirmPreparation":
      return game.confirmPreparation(args[0], now, random);
    case "collectPreparation":
      return game.collectPreparation(args[0], args[1], now);
    case "trainPreparation":
      return game.trainPreparation(args[0], args[1], now);
    case "work":
      return game.work(args[0], now, args[1]);
    case "deploy":
    case "startConvoy":
      return game[op](args[0], args[1], args[2], now, random, args[3], args[4], args[5]);
    case "collectSupply":
      return game.collectSupply(now);
    case "crossingOrder":
    case "chooseBridge":
    case "upgrade":
    case "develop":
    case "station":
    case "finishGuide":
    case "showRecovery":
    case "frontPreference":
    case "claimExpedition":
    case "chooseRegionPact":
      return game[op](...args);
    default:
      throw new Error("未知指令");
  }
}
exports.advance = advance;
exports.command = command;
exports.corridorSnapshot = corridorSnapshot;
exports.deliver = deliver;
exports.departureBlock = departureBlock;
exports.newWorld = newWorld;
exports.openGame = openGame;
exports.shudaoSites = shudaoSites;
exports.worldCommand = worldCommand;
exports.worldView = worldView;
