import officers from '../../data/officers.json';
import {commandPerStar,skillPower} from './stars';

export function officerProfile(index,progress,skin=false){
  const hero=officers[index];
  return {index,name:hero.name,asset:hero.asset,weapon:progress.weapon?hero.weapon:null,level:progress.level,stars:progress.stars,
    attack:((progress.level-1)*5+progress.weapon*7+(progress.stars-1)*commandPerStar)/100,
    faction:hero.faction, skin:skin,
    skills:hero.skills.filter(s=>s.unlock<=progress.level).map(s=>({...s,amount:skillPower(s,progress.skill,progress.stars)}))};
}
