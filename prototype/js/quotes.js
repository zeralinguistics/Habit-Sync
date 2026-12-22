/* quotes.js: words for the quote scene (ui-quote.js), since version 0.15. The owner likes quotes. Each line: id, words, who, and what kind of moment it fits.
   Only lines with a known source are signed with a person: the work is named here so it can be looked up. Lines signed "Your hunter" were written for this app.
   None of them is about a body. E.quoteNow() picks one that fits the day and was not shown lately; the same day keeps its first quote. No DOM here. */
(function(){
'use strict';
const HS=window.HS=window.HS||{},E=HS.E;
HS.QUOTES=[
  ['fall7','Fall seven times, stand up eight.','Japanese proverb','back'],
  ['feet','A journey of a thousand miles starts beneath your feet.','Lao Tzu','start'],                                   /* Tao Te Ching 64 */
  ['mighty','Conquering others takes force. Conquering yourself is strength.','Lao Tzu','will'],                              /* Tao Te Ching 33 */
  ['way','What stands in the way becomes the way.','Marcus Aurelius','hard'],                                               /* Meditations 5.20 */
  ['dawn','I am rising to do the work of a human being.','Marcus Aurelius','start'],                                        /* Meditations 5.1 */
  ['imagine','We suffer more often in imagination than in reality.','Seneca','hard'],                                       /* Letters 13 */
  ['dare','It is not because things are difficult that we do not dare. It is because we do not dare that they are difficult.','Seneca','start'],                                      /* Letters 104 */
  ['sudden','No great thing is created suddenly.','Epictetus','slow'],                                                      /* Discourses 1.15 */
  ['firstsay','First say to yourself what you would be. Then do what you have to do.','Epictetus','will'],                  /* Discourses 3.23 */
  ['victory','Today is victory over yourself of yesterday.','Miyamoto Musashi','train'],                                    /* The Book of Five Rings, Water */
  ['road','Step by step, walk the thousand-mile road.','Miyamoto Musashi','slow'],                                          /* The Book of Five Rings, Water */
  ['through','The best way out is always through.','Robert Frost','hard'],                                                  /* A Servant to Servants, 1914 */
  ['miles','I have promises to keep, and miles to go before I sleep.','Robert Frost','night'],                              /* Stopping by Woods, 1923 */
  ['captain','I am the master of my fate, I am the captain of my soul.','William Ernest Henley','will'],                    /* Invictus */
  ['yield','To strive, to seek, to find, and not to yield.','Alfred Tennyson','hard'],                                      /* Ulysses */
  ['why','He who has a why to live can bear almost any how.','Friedrich Nietzsche','hard'],                                 /* Twilight of the Idols */
  ['arena','The credit belongs to the one who is actually in the arena.','Theodore Roosevelt','train'],                     /* Citizenship in a Republic, 1910 */
  ['mightythings','Far better it is to dare mighty things.','Theodore Roosevelt','start'],                                  /* The Strenuous Life, 1899 */
  ['doubts','Our doubts are traitors, and make us lose the good we oft might win, by fearing to attempt.','William Shakespeare','start'],   /* Measure for Measure 1.4 */
  ['rise','We never know how high we are till we are called to rise.','Emily Dickinson','start'],
  ['bold','Fortune favours the bold.','Virgil','start'],                                                                   /* Aeneid 10 */
  ['stone','Dripping water hollows out the stone.','Ovid','slow'],                                                          /* Letters from the Black Sea 4.10 */
  ['field','A field that has rested gives a bountiful crop.','Ovid','rest'],                                                /* The Art of Love 2 */
  ['lift','Lift yourself by your own self.','Bhagavad Gita','will'],                                                        /* 6.5 */
  ['fruits','You have a right to your work, never to its fruits.','Bhagavad Gita','slow'],                                  /* 2.47 */
  ['arise','Arise, awake, and stop not till the goal is reached.','Swami Vivekananda','start'],
  ['minute','Fill the unforgiving minute with sixty seconds\u2019 worth of distance run.','Rudyard Kipling','train'],        /* If */
  ['begin','Begin. To begin is half the work.','Ausonius','start'],                                                         /* Epigrams */
  ['where','Do what you can, with what you\u2019ve got, where you are.','Bill Widener','back'],                             /* quoted in Roosevelt's Autobiography */
  ['softer','Nothing is softer than water, yet nothing is better at wearing down the hard.','Lao Tzu','slow'],              /* Tao Te Ching 78 */
  ['aesop','Slow and steady wins the race.','Aesop','slow'],
  ['afraid','Always do what you are afraid to do.','Ralph Waldo Emerson','hard'],                                           /* Heroism */
  ['enth','Nothing great was ever achieved without enthusiasm.','Ralph Waldo Emerson','train'],                             /* Circles */
  ['struggle','If there is no struggle, there is no progress.','Frederick Douglass','hard'],                                /* West India Emancipation, 1857 */
  ['order','Victory awaits him who has everything in order.','Roald Amundsen','will'],                                      /* The South Pole */
  ['endure','By endurance we conquer.','Shackleton family motto','hard'],
  ['strokes','Little strokes fell great oaks.','Benjamin Franklin','slow'],                                                 /* Poor Richard's Almanack */
  ['odyssey','There is a time for many words, and there is also a time for sleep.','Homer','night'],                        /* Odyssey 11 */
  ['still','Be not afraid of going slowly. Be afraid only of standing still.','Chinese proverb','slow'],
  ['helmet','After victory, tighten the cords of your helmet.','Japanese proverb','win'],
  ['power','To keep going is power.','Japanese proverb','slow'],
  ['monkey','Even monkeys fall from trees.','Japanese proverb','back'],
  ['seas','Smooth seas never made a skilled sailor.','Proverb','hard'],
  ['far','Little by little, one walks far.','Peruvian proverb','slow'],
  ['hgate','The gate does not open because you are ready. You get ready because it opens.','Your hunter','start'],
  ['hrep','Nobody sees the rep you almost skipped. You do.','Your hunter','train'],
  ['hvisit','Motivation visits. Discipline lives here.','Your hunter','will'],
  ['hshadow','Rise. Shadows only follow the one who moves.','Your hunter','start'],
  ['harmy','One meal, one set, one glass. That is how an army is built.','Your hunter','slow'],
  ['hrest','Rest is not the end of the quest. It is where the strength arrives.','Your hunter','rest'],
  ['hvote','Yesterday does not get a vote today.','Your hunter','back'],
  ['hloud','Level up quietly. Let the gate be loud.','Your hunter','win'],
  ['hsmall','Small today. Unstoppable in a row.','Your hunter','slow'],
  ['hdark','The dungeon is dark for everyone. Bring your own light.','Your hunter','hard'],
  ['hdone','Done today is worth more than perfect someday.','Your hunter','start']
].map(q=>({id:q[0],t:q[1],by:q[2],k:q[3]}));
const BY={};HS.QUOTES.forEach(q=>{BY[q.id]=q});
if(!E)return;
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
/* what the day needs to hear, most fitting first */
E.quoteMood=function(){
  const S=E.S(),d=E.day(),m=E.nowMin(),y=S.days[E.keyOffset(-1)],l=E.checkedIn&&E.checkedIn(d.reh)?E.light(d.reh):null;
  if(d.workout==='pain'||d.workout==='pass'||l==='red'||E.planFor()==='Rest'&&!d.workout)return['rest','slow'];
  if(m>=1290||m<240)return['night','rest','slow'];
  if(d.workout==='done'||d.spark)return['win','slow','will'];
  if(E.keyOffset(-1)>S.start&&(!y||!y.spark))return['back','start','hard'];
  if(m<660)return['start','will','train'];
  return['train','hard','will'];
};
/* the next one that was not shown lately: kinds that fit come first, and the last thirty are left out as long as there are others */
E.quoteNext=function(after){
  const Q=E.S().quote,kinds=E.quoteMood(),seen=new Set(Q.seen.slice(-30).concat(after?[after]:[]));
  let l=HS.QUOTES.filter(q=>!seen.has(q.id));if(!l.length)l=HS.QUOTES.filter(q=>q.id!==after);
  const seed=E.dkey()+Q.seen.length,rank=q=>{const i=kinds.indexOf(q.k);return(i<0?6:i*2)+hash(seed+q.id)%1000/1000*2.2};
  const x=l.slice().sort((a,b)=>rank(a)-rank(b))[0];
  Q.seen=Q.seen.filter(i=>i!==x.id).concat(x.id).slice(-30);E.persist();return x;
};
/* the quote of the day: the first one of a day stays its quote */
E.quoteToday=function(){
  const Q=E.S().quote;if(Q.dk===E.dkey()&&BY[Q.id])return BY[Q.id];
  const x=E.quoteNext();Q.dk=E.dkey();Q.id=x.id;E.persist();return x;
};
E.quoteFav=function(id){const f=E.S().quote.fav,i=f.indexOf(id);if(i<0)f.push(id);else f.splice(i,1);E.save();return i<0};
/* once a day, the first time the app is opened (from 4 am, not late at night), from the second day on */
E.quoteDue=function(){const S=E.S(),m=E.nowMin();return S.quote.on&&S.quote.day!==E.dkey()&&m>=240&&m<1320&&S.start<E.dkey()&&Object.keys(S.days).length>=2};
})();
