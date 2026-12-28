window.MAP = {
  style: 3,
  chapters: [{title: 'A small memory', color: 'sub'}],
  traveller: (s, x, y) => s.msg(x, y, 'price?'),
  title: 'Caching, the map',
  layers: [
    {name: 'reading', note: 'get an answer faster', color: 'sub', ideas: ['hit', 'miss']},
    {name: 'forgetting', note: 'keep it true', color: 'warn', ideas: ['expiry', 'eviction']},
  ],
  ends: [['client', 'l', 0], ['database', 'r', 0]],
};
