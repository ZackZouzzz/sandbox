export const theatreBounds=[101,27,124,38];
export const theatreLabels=[['秦岭',106.7,34.1],['江水',111.4,30.4],['淮水',116.8,33.25],['东海',122.6,30.5]];
export const theatreImage=(region='overview')=>'region-painted-'+region+'.webp';

export function siteBuilding(site){
  if(site.campaign)return 'town-6';
  return {food:'farm-3',wood:'forest-3',stone:'quarry-3'}[site.land]||'camp-3';
}
export function frontField(site){
  if(site?.veteran==='huochuan'||site?.weekly==='weekly-fire')return 'hengjiang-field.webp';
  if(site?.name==='流寇营地')return 'front-camp.webp';
  if(!site||!['west','central','east'].includes(site.region))return '';
  return site.campaign||!site.land||site.land==='food'&&site.region!=='west'?'front-'+site.region+'.webp':'';
}

