// Demo data: a fake campus "demo.edu". Log in as any of these with password "password123".
const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error(`CampusMatch needs Node 22 or newer (you have ${process.versions.node}).`);
  console.error('Termux: run "pkg upgrade nodejs".');
  process.exit(1);
}

const { default: bcrypt } = await import('bcryptjs');
const { db } = await import('./db.js');

const hash = bcrypt.hashSync('password123', 10);

const people = [
  ['Aarav', 'man', 'women', 21, 'Computer Science', 3, 'Builds side projects at 2am and believes in filter coffee.', ['coding', 'chess', 'coffee', 'football'], 'ocean'],
  ['Meera', 'woman', 'men', 20, 'Psychology', 2, 'Bookstore wanderer. Will absolutely judge your playlist.', ['books', 'music', 'coffee', 'travel'], 'berry'],
  ['Kabir', 'man', 'women', 22, 'Mechanical Engineering', 4, 'Gym, gear heads and bad puns.', ['fitness', 'cars', 'movies', 'football'], 'forest'],
  ['Ishita', 'woman', 'men', 21, 'Design', 3, 'Sketchbook always in my bag. Ask me about my cat.', ['art', 'cats', 'photography', 'music'], 'lilac'],
  ['Rohan', 'man', 'everyone', 20, 'Economics', 2, 'Debate club survivor. Looking for someone who argues back.', ['debate', 'chess', 'travel', 'cooking'], 'gold'],
  ['Naina', 'woman', 'everyone', 22, 'Biotechnology', 4, 'Lab by day, K-dramas by night.', ['movies', 'cooking', 'hiking', 'books'], 'mint'],
  ['Dev', 'man', 'women', 23, 'MBA', 1, 'Startup nerd. I make a great biryani.', ['cooking', 'startups', 'cricket', 'travel'], 'sunset'],
  ['Sana', 'woman', 'men', 19, 'English Literature', 1, 'Poetry nights and long walks to the canteen.', ['books', 'poetry', 'music', 'hiking'], 'sky'],
  ['Zoya', 'nonbinary', 'everyone', 21, 'Film Studies', 3, 'Short films, thrift shops, strong opinions on pasta.', ['movies', 'photography', 'cooking', 'art'], 'berry'],
];

let created = 0;
await db.transaction(async (tx) => {
  for (const [name, gender, lookingFor, age, branch, year, bio, interests, avatar] of people) {
    const email = `${name.toLowerCase()}@demo.edu`;
    if (await tx.prepare('SELECT 1 AS ok FROM users WHERE email = ?').get(email)) continue;
    const { lastInsertRowid } = await tx
      .prepare(`INSERT INTO users (email, password_hash, name, college, verified) VALUES (?, ?, ?, 'demo.edu', 1)`)
      .run(email, hash, name);
    await tx
      .prepare(`INSERT INTO profiles (user_id, age, gender, looking_for, branch, year, bio, interests, avatar)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(lastInsertRowid, age, gender, lookingFor, branch, year, bio, JSON.stringify(interests), avatar);
    created++;
  }

  // A few people already like Aarav, so liking Meera / Ishita / Naina back shows the match animation.
  const idOf = async (name) => (await tx.prepare('SELECT id FROM users WHERE email = ?').get(`${name.toLowerCase()}@demo.edu`))?.id;
  const aarav = await idOf('Aarav');
  for (const name of ['Meera', 'Ishita', 'Naina']) {
    const id = await idOf(name);
    if (id && aarav) await tx.prepare(`INSERT OR IGNORE INTO swipes (from_id, to_id, action) VALUES (?, ?, 'like')`).run(id, aarav);
  }
});

console.log(`Seeded ${created} demo users (password: password123). Try aarav@demo.edu or meera@demo.edu`);
