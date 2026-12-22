const BUNCH_OF_PRODUCTS = ['125031069','124409513','124409050','124409491','125028942','124409157','124365339','124163777','124398161','125029858','124409202','125002770','124409160','124409082','124392856','124396488','125036900','125036907','124409479','124365387','125036885','125028883','125028887','125035485','124396485','125029666','124409166','125031078','124195771','124409449','125002652','125025887','124409048','125028910','124409352','125035478'];

export function getRecommendations(n){
  const shuffled = [...BUNCH_OF_PRODUCTS]; 
    
  for (let i = shuffled.length - 1; i >= shuffled.length - n && i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const products = shuffled.slice(-n).map( pid => ({ id: pid }) );
  return products;
}