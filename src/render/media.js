import officers from '../data/officers.json';
// Keep these paths relative so the game can be hosted under a subdirectory.
// Portraits are square, icon assets are square, and effects have a transparent background.
export function initMedia() {
  const portraits = Object.fromEntries(officers.map(hero=>[hero.asset,'assets/heroes/'+hero.asset+'.jpg']));
  const units = {
    spear:'assets/units/spear.jpg', horse:'assets/units/horse.jpg',
    engineer:'assets/units/engineer.jpg', bow:'assets/units/bow.jpg'
  };
  const weapons = {default:'assets/items/weapon.jpg'};
  const effects = {
    convoy:'assets/effects/shudao-convoy.webp', convoyCart:'assets/effects/grain-cart.webp',
    skill:'assets/effects/skill.gif', battlefield:'assets/effects/battlefield.jpg', garrison:'assets/heroes/garrison.jpg',
    alliedFighter:'assets/effects/ally-commander.webp', enemyFighter:'assets/effects/enemy-commander.webp'
  };
  const music = {
    city:{name:'茉莉花',path:'assets/audio/jasmine-city.mp3'},
    world:{name:'云关行',path:'assets/audio/cloud-pass.mp3'},
    battle:{name:'旌鼓',path:'assets/audio/war-drums.mp3'}
  };
  const sounds = {
    strike:'assets/audio/strike.mp3', critical:'assets/audio/critical.mp3',
    attack:'assets/audio/skill-attack.mp3', unit:'assets/audio/skill-unit.mp3', guard:'assets/audio/skill-guard.mp3',
    victory:'assets/audio/victory.mp3'
  };
  for(const kind of ['blade','ward','thrust','fire','charge','thunder'])sounds['cast-'+kind]='assets/audio/cast-'+kind+'.mp3';
  const skillFx = {};
  const buildingStages = {
    town:['草庐','木廊小院','栅门公署','青瓦县衙','谯楼府门','双厢府署','石垒郡府','重檐城楼','望楼重城','州府雄城'],
    farm:['河湾薄田','分畦麦田','守田草庐','引水田渠','水车灌田','田间双仓','层畦梯田','渠畔粮仓','联仓田庄','青川大粮庄'],
    forest:['山口伐木地','遮雨木棚','林边作坊','劈木场','储木棚','大木作','吊木架场','连栋木坊','围栅木场','官营木材场'],
    quarry:['山脚石窝','条石堆场','石匠棚','运石坡道','起石架','双层石台','吊石作坊','连坊石场','双架石场','青川大石场'],
    camp:['行军帐','双帐营','操练场','围栅营','中军帐','射圃兵营','辕门军营','望楼校场','双楼大营','都督军府']
  };
  const buildingImage = (id,level) => 'assets/buildings/'+id+'-'+level+'.webp';
  function image(path, fallback, className='') {
    return '<span class="media '+className+'" aria-hidden="true"><span>'+fallback+'</span>'+
      (path?'<img src="'+path+'" alt="" decoding="async">':'')+'</span>';
  }
  // Missing or replacement artwork should never affect the controls below it.
  document.addEventListener('error', event => {
    if (event.target.matches?.('.media img, .skill-effect, .building-art')) event.target.hidden = true;
  },true);
  globalThis.SanguoMedia = {portraits,units,weapons,effects,music,sounds,skillFx,buildingStages,buildingImage,image};
}
