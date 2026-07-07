import fs from 'fs';
import cors from 'cors';
import express from 'express';
import jwt from 'jsonwebtoken';
import path from 'path';
import sqlite3 from 'sqlite3';

const app = express();
const port = Number(process.env.PORT || 4000);
const jwtSecret = 'harmony-local-demo-secret';
const catalogVersion = 'itunes-catalog-min10-covers-v10';
const dbPath = path.join(process.cwd(), 'server', 'data', 'harmony.sqlite');
const db = new sqlite3.Database(dbPath);
const minimumVisibleArtistSongs = 10;

app.use(cors());
app.use(express.json());

type Row = Record<string, unknown>;
type ItunesTrack = {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
};

const all = <T extends Row>(sql: string, params: unknown[] = []) =>
  new Promise<T[]>((resolve, reject) => db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows as T[]))));

const get = <T extends Row>(sql: string, params: unknown[] = []) =>
  new Promise<T | undefined>((resolve, reject) => db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row as T))));

const run = (sql: string, params: unknown[] = []) =>
  new Promise<{ lastID: number; changes: number }>((resolve, reject) => {
    db.run(sql, params, function (error) {
      error ? reject(error) : resolve({ lastID: this.lastID, changes: this.changes });
    });
  });

const artistTerms = [
  "The Weeknd", "Taylor Swift", "Bad Bunny", "Dua Lipa", "Billie Eilish", "Harry Styles",
  "SZA", "Drake", "Beyonce", "Ariana Grande", "Post Malone", "Coldplay",
  "Kendrick Lamar", "Olivia Rodrigo", "Rihanna", "Bruno Mars", "Ed Sheeran", "Adele",
  "Lady Gaga", "Justin Bieber", "Travis Scott", "Miley Cyrus", "Doja Cat", "Nicki Minaj",
  "Eminem", "Imagine Dragons", "Maroon 5", "Linkin Park", "Queen", "Michael Jackson",
  "Madonna", "Elton John", "The Beatles", "Metallica", "Nirvana", "Red Hot Chili Peppers",
  "Alicia Keys", "Usher", "Frank Ocean", "Tyler The Creator", "J. Cole", "Future",
  "Metro Boomin", "Foo Fighters", "Pearl Jam", "Green Day", "U2", "Oasis",
  "Radiohead", "The Cure", "Depeche Mode", "Whitney Houston", "Mariah Carey", "Prince",
  "Stevie Wonder", "Bob Marley", "Sia", "Katy Perry", "Selena Gomez", "Demi Lovato",
  "Camila Cabello", "Shawn Mendes", "One Direction", "Twenty One Pilots", "Paramore", "R.E.M.",
  "The Rolling Stones", "AC/DC", "Bon Jovi", "Guns N Roses", "Hozier", "Noah Kahan",
  "Zach Bryan", "Morgan Wallen", "Luke Combs", "Kacey Musgraves", "Sam Smith", "The Killers",
  "Muse", "Gorillaz", "Lana Del Rey", "Halsey", "Tame Impala", "The Strokes",
  "Arctic Monkeys", "Daft Punk", "Florence and the Machine", "Dua Saleh", "Charli XCX", "Little Mix",
  "Stormzy", "Central Cee", "Dave", "Skepta", "Lewis Capaldi", "George Ezra",
  "Sam Fender", "Amy Winehouse", "Robbie Williams", "Spice Girls", "Blur", "The 1975",
  "Pink Floyd", "Led Zeppelin", "David Bowie", "Bizarrap", "Duki", "Nicki Nicole",
  "Maria Becerra", "Tini", "Lali", "Emilia", "Trueno", "Wos",
  "Khea", "Cazzu", "Paulo Londra", "Tiago PZK", "YSY A", "Neo Pistea",
  "Nathy Peluso", "Dillom", "Milo J", "Rusherking", "FMK", "Lit Killah",
  "L-Gante", "La Joaqui", "Airbag", "Soda Stereo", "Gustavo Cerati", "Charly Garcia",
  "Fito Paez", "Andres Calamaro", "Los Fabulosos Cadillacs", "Los Enanitos Verdes", "Virus", "Babasónicos",
  "Miranda!", "Tan Bionica", "Abel Pintos", "Soledad Pastorutti", "Chaqueño Palavecino", "Peso Pluma",
  "Natanael Cano", "Junior H", "Fuerza Regida", "Grupo Frontera", "Carin Leon", "Christian Nodal",
  "Luis Miguel", "Mana", "Juan Gabriel", "Vicente Fernandez", "Alejandro Fernandez", "Julieta Venegas",
  "Cafe Tacvba", "Molotov", "Caifanes", "Zoé", "Reik", "Belanova",
  "RBD", "Thalia", "Paulina Rubio", "Gloria Trevi", "Danna Paola", "Jesse & Joy",
  "Natalia Lafourcade", "Leon Larregui", "Santa Fe Klan", "Cartel de Santa", "Ximena Sariñana", "Los Angeles Azules",
  "Bronco", "Intocable", "Banda MS", "Calibre 50", "Rosalia", "C. Tangana",
  "Quevedo", "Aitana", "Bad Gyal", "Lola Indigo", "Natos y Waor", "Mala Rodriguez",
  "La Oreja de Van Gogh", "Alejandro Sanz", "Enrique Iglesias", "Pablo Alboran", "Melendi", "Estopa",
  "Hombres G", "Mecano", "Fito y Fitipaldis", "Leiva", "Vetusta Morla", "Dani Martin",
  "El Canto del Loco", "Amaia", "Rozalen", "Vanesa Martin", "Beret", "Morad",
  "Rels B", "Yung Beef", "Omar Montes", "SFDK", "Nach", "Kase.O",
  "India Martinez", "David Bisbal", "Manuel Carrasco", "Luz Casal", "Heroes del Silencio", "Karol G",
  "Shakira", "Feid", "J Balvin", "Maluma", "Anitta", "Rauw Alejandro",
  "Myke Towers", "Ozuna", "Nicky Jam", "Daddy Yankee", "Aventura", "Romeo Santos",
  "Camilo", "Sebastian Yatra", "Manuel Turizo", "Morat", "Juanes", "Carlos Vives",
  "Fonseca", "Don Omar", "Wisin y Yandel", "Plan B", "Arcangel", "De La Ghetto",
  "Tego Calderon", "Ivy Queen", "Calle 13", "Residente", "Nio Garcia", "Sech",
  "Jhayco", "Chencho Corleone", "Lunay", "Danny Ocean", "Micro TDH", "Piso 21",
  "Mau y Ricky", "CNCO", "Chayanne", "Marc Anthony", "Ricky Martin"
];

const seedTerms = [
  'Al Bano', 'Al Bano & Romina Power', 'Keane', 'Laura Pausini', 'Los Enanitos Verdes',
  'Mana', 'Maná', 'Soda Stereo', 'Gustavo Cerati', 'Charly Garcia',
  'Fito Paez', 'Andres Calamaro', 'Miguel Mateos', 'Virus', 'GIT',
  'Los Prisioneros', 'La Ley', 'Aterciopelados', 'Hombres G', 'Mecano',
  'La Oreja de Van Gogh', 'Heroes del Silencio', 'Alejandro Sanz', 'Joan Manuel Serrat', 'Nino Bravo',
  'Miguel Bose', 'Raphael', 'Rocio Durcal', 'Luis Miguel', 'Juan Gabriel',
  'Jose Jose', 'Camilo Sesto', 'Roberto Carlos', 'Julio Iglesias', 'Enrique Iglesias',
  'Ricardo Arjona', 'Franco De Vita', 'Ricardo Montaner', 'Chayanne', 'Ricky Martin',
  'Marc Anthony', 'Gloria Estefan', 'Shakira', 'Juanes', 'Carlos Vives',
  'The Beatles', 'Queen', 'Elton John', 'Billy Joel', 'Fleetwood Mac',
  'The Police', 'Sting', 'Phil Collins', 'Genesis', 'Bee Gees',
  'ABBA', 'U2', 'Oasis', 'Coldplay', 'Radiohead',
  'Travis', 'Snow Patrol', 'The Verve', 'Blur', 'The Cure',
  'Depeche Mode', 'Duran Duran', 'Tears for Fears', 'Simple Minds', 'Eurythmics',
  'Pet Shop Boys', 'George Michael', 'Wham!', 'David Bowie', 'Pink Floyd',
  'Led Zeppelin', 'The Rolling Stones', 'Dire Straits', 'Bon Jovi', 'Aerosmith',
  'Guns N Roses', 'Metallica', 'Nirvana', 'Pearl Jam', 'R.E.M.',
  'Red Hot Chili Peppers', 'Green Day', 'Foo Fighters', 'Michael Jackson', 'Madonna',
  'Prince', 'Whitney Houston', 'Mariah Carey', 'Stevie Wonder', 'Lionel Richie',
  'Toto', 'Chicago', 'Air Supply', 'Roxette', 'A-ha',
  'Supertramp', 'Electric Light Orchestra', 'Creedence Clearwater Revival', 'The Beach Boys', 'Simon & Garfunkel',
  'Rod Stewart', 'Bryan Adams', 'Celine Dion', 'Adele', 'Amy Winehouse',
  'Andrea Bocelli', 'Eros Ramazzotti', 'Tiziano Ferro', 'Zucchero', 'Mina',
  'Adriano Celentano', 'Lucio Dalla', 'Vasco Rossi', 'Ligabue', 'Giorgia',
  'Elisa', 'Nek', 'Marco Mengoni', 'Il Volo', 'Raffaella Carra',
  'The Weeknd', 'Taylor Swift', 'Dua Lipa', 'Billie Eilish', 'Harry Styles',
  'Drake', 'Duki', 'Bizarrap', 'Nicki Nicole', 'Maria Becerra',
  'Tini', 'Trueno', 'Peso Pluma', 'Natanael Cano', 'Junior H',
  'Fuerza Regida', 'Carin Leon', 'Christian Nodal', 'Rosalia', 'C. Tangana',
  'Quevedo', 'Aitana', 'Bad Gyal', 'Estopa', 'Karol G',
  'Feid', 'J Balvin', 'Maluma', 'Rauw Alejandro', 'Daddy Yankee',
  'Romeo Santos', 'Maneskin', 'Mahmood', 'Sfera Ebbasta', 't.A.T.u.',
  'Kino', 'Miyagi', 'Little Big', 'Zemfira', 'Dima Bilan',
  'Basta', 'Molchat Doma', 'Daft Punk', 'Stromae', 'Indila',
  'Aya Nakamura', 'Rammstein', 'Kraftwerk', 'Avicii', 'BTS',
  'BLACKPINK', 'NewJeans', 'YOASOBI', 'Hikaru Utada', 'Arijit Singh',
  'A.R. Rahman', 'Wizkid', 'Burna Boy', 'Rema', 'Amr Diab',
  'Nancy Ajram', 'Tarkan', 'Anitta', 'Caetano Veloso', 'Mon Laferte',
  'Jorge Drexler'
];

const globalArtistBackfill = [
  "Al Bano",
  "Al Bano & Romina Power",
  "Keane",
  "Laura Pausini",
  "Los Enanitos Verdes",
  "Mana",
  "Maná",
  "Soda Stereo",
  "Gustavo Cerati",
  "Charly Garcia",
  "Fito Paez",
  "Andres Calamaro",
  "Miguel Mateos",
  "Virus",
  "GIT",
  "Los Prisioneros",
  "La Ley",
  "Aterciopelados",
  "Hombres G",
  "Mecano",
  "La Oreja de Van Gogh",
  "Heroes del Silencio",
  "Alejandro Sanz",
  "Joan Manuel Serrat",
  "Nino Bravo",
  "Miguel Bose",
  "Raphael",
  "Rocio Durcal",
  "Luis Miguel",
  "Juan Gabriel",
  "Jose Jose",
  "Camilo Sesto",
  "Roberto Carlos",
  "Julio Iglesias",
  "Enrique Iglesias",
  "Ricardo Arjona",
  "Franco De Vita",
  "Ricardo Montaner",
  "Chayanne",
  "Ricky Martin",
  "Marc Anthony",
  "Gloria Estefan",
  "Shakira",
  "Juanes",
  "Carlos Vives",
  "Maná",
  "The Beatles",
  "Queen",
  "Elton John",
  "Billy Joel",
  "Fleetwood Mac",
  "The Police",
  "Sting",
  "Phil Collins",
  "Genesis",
  "Bee Gees",
  "ABBA",
  "U2",
  "Oasis",
  "Coldplay",
  "Radiohead",
  "Keane",
  "Travis",
  "Snow Patrol",
  "The Verve",
  "Blur",
  "The Cure",
  "Depeche Mode",
  "Duran Duran",
  "Tears for Fears",
  "Simple Minds",
  "Eurythmics",
  "Pet Shop Boys",
  "George Michael",
  "Wham!",
  "David Bowie",
  "Pink Floyd",
  "Led Zeppelin",
  "The Rolling Stones",
  "Dire Straits",
  "Bon Jovi",
  "Aerosmith",
  "Guns N Roses",
  "Metallica",
  "Nirvana",
  "Pearl Jam",
  "R.E.M.",
  "Red Hot Chili Peppers",
  "Green Day",
  "Foo Fighters",
  "Michael Jackson",
  "Madonna",
  "Prince",
  "Whitney Houston",
  "Mariah Carey",
  "Stevie Wonder",
  "Lionel Richie",
  "Toto",
  "Chicago",
  "Air Supply",
  "Roxette",
  "A-ha",
  "Supertramp",
  "Electric Light Orchestra",
  "Creedence Clearwater Revival",
  "The Beach Boys",
  "Simon & Garfunkel",
  "Rod Stewart",
  "Bryan Adams",
  "Celine Dion",
  "Adele",
  "Amy Winehouse",
  "Andrea Bocelli",
  "Eros Ramazzotti",
  "Tiziano Ferro",
  "Zucchero",
  "Mina",
  "Adriano Celentano",
  "Lucio Dalla",
  "Vasco Rossi",
  "Ligabue",
  "Giorgia",
  "Elisa",
  "Nek",
  "Marco Mengoni",
  "Il Volo",
  "Raffaella Carra",
  "Laura Pausini",
  "Eros Ramazzotti",
  "Andrea Bocelli",
  "Maneskin",
  "Mahmood",
  "Tiziano Ferro",
  "Mina",
  "Adriano Celentano",
  "Lucio Dalla",
  "Vasco Rossi",
  "Ligabue",
  "Zucchero",
  "Jovanotti",
  "Giorgia",
  "Elisa",
  "Annalisa",
  "Fedez",
  "Sfera Ebbasta",
  "Lazza",
  "Ultimo",
  "Pinguini Tattici Nucleari",
  "Gianna Nannini",
  "Franco Battiato",
  "Raffaella Carra",
  "Il Volo",
  "Nek",
  "Marco Mengoni",
  "Fabri Fibra",
  "Marracash",
  "Salmo",
  "Madame",
  "Blanco",
  "Elodie",
  "Francesco Gabbani",
  "Kino",
  "Viktor Tsoi",
  "t.A.T.u.",
  "Miyagi",
  "Miyagi & Andy Panda",
  "Morgenshtern",
  "Little Big",
  "Serebro",
  "Zemfira",
  "Dima Bilan",
  "Polina Gagarina",
  "Max Korzh",
  "Basta",
  "Noize MC",
  "Bi-2",
  "Mumiy Troll",
  "Leningrad",
  "Timati",
  "Egor Kreed",
  "Nyusha",
  "Monetochka",
  "IC3PEAK",
  "Gorky Park",
  "Alla Pugacheva",
  "Philipp Kirkorov",
  "Sergey Lazarev",
  "Alyona Shvets",
  "Molchat Doma",
  "Daft Punk",
  "Stromae",
  "Indila",
  "Aya Nakamura",
  "Christine and the Queens",
  "Edith Piaf",
  "Serge Gainsbourg",
  "Mylene Farmer",
  "Phoenix",
  "Air",
  "Justice",
  "David Guetta",
  "DJ Snake",
  "Zaz",
  "Angèle",
  "M",
  "Clara Luciani",
  "Vianney",
  "Orelsan",
  "Nekfeu",
  "Rammstein",
  "Kraftwerk",
  "Nena",
  "Tokio Hotel",
  "Scorpions",
  "Modern Talking",
  "Milky Chance",
  "AnnenMayKantereit",
  "Cro",
  "Apache 207",
  "Trettmann",
  "Nina Chuba",
  "Peter Fox",
  "Die Toten Hosen",
  "Die Ärzte",
  "ABBA",
  "Avicii",
  "Swedish House Mafia",
  "Zara Larsson",
  "Robyn",
  "Tove Lo",
  "AURORA",
  "Kygo",
  "Sigrid",
  "a-ha",
  "Lykke Li",
  "First Aid Kit",
  "The Cardigans",
  "Roxette",
  "Ace of Base",
  "BTS",
  "BLACKPINK",
  "NewJeans",
  "Stray Kids",
  "TWICE",
  "EXO",
  "SEVENTEEN",
  "IVE",
  "LE SSERAFIM",
  "Jung Kook",
  "IU",
  "PSY",
  "BigBang",
  "Red Velvet",
  "ATEEZ",
  "NCT 127",
  "aespa",
  "ENHYPEN",
  "YOASOBI",
  "Hikaru Utada",
  "Ado",
  "LiSA",
  "ONE OK ROCK",
  "King Gnu",
  "Kenshi Yonezu",
  "RADWIMPS",
  "BABYMETAL",
  "X Japan",
  "Official HIGE DANdism",
  "Aimyon",
  "Sakurazaka46",
  "Perfume",
  "Creepy Nuts",
  "Arijit Singh",
  "A.R. Rahman",
  "Diljit Dosanjh",
  "Badshah",
  "Neha Kakkar",
  "Shreya Ghoshal",
  "Sonu Nigam",
  "Lata Mangeshkar",
  "Kishore Kumar",
  "Sidhu Moose Wala",
  "AP Dhillon",
  "DIVINE",
  "King",
  "Anirudh Ravichander",
  "Wizkid",
  "Burna Boy",
  "Davido",
  "Tems",
  "Rema",
  "Asake",
  "Ayra Starr",
  "CKay",
  "Fireboy DML",
  "Tiwa Savage",
  "Yemi Alade",
  "Fela Kuti",
  "Omah Lay",
  "Libianca",
  "Amr Diab",
  "Fairuz",
  "Nancy Ajram",
  "Elissa",
  "Sherine",
  "Tamer Hosny",
  "Marwan Pablo",
  "Mohamed Ramadan",
  "Saad Lamjarred",
  "Balti",
  "Dhafer Youssef",
  "Sezen Aksu",
  "Tarkan",
  "Mabel Matiz",
  "Edis",
  "Hadise",
  "Aleyna Tilki",
  "Gulsen",
  "Mor ve Otesi",
  "Duman",
  "Ceza",
  "Caetano Veloso",
  "Gilberto Gil",
  "Anitta",
  "Ludmilla",
  "Marisa Monte",
  "Ivete Sangalo",
  "Jorge Ben Jor",
  "Seu Jorge",
  "Legiao Urbana",
  "Os Paralamas do Sucesso",
  "Sepultura",
  "Pabllo Vittar",
  "Luisa Sonza",
  "Alok",
  "Sertanejo Universitario",
  "Mon Laferte",
  "Los Prisioneros",
  "Violeta Parra",
  "Ana Tijoux",
  "Javiera Mena",
  "Cami",
  "Gepe",
  "Beto Cuevas",
  "La Ley",
  "31 Minutos",
  "Cuarteto de Nos",
  "No Te Va Gustar",
  "Jorge Drexler",
  "Natalia Oreiro",
  "La Vela Puerca",
  "Bajofondo",
  "Jaime Roos",
  "Feu! Chatterton",
  "Rosana",
  "Manu Chao",
  "Bomba Estereo",
  "Monsieur Perine",
  "Silvana Estrada",
  "Kevin Kaarl",
  "Gera MX",
  "Kany Garcia",
  "Lila Downs",
  "Nino Bravo",
  "Joan Manuel Serrat",
  "Miguel Bose",
  "Raphael",
  "Rocio Durcal",
  "Camaron de la Isla",
  "Paco de Lucia"
];


const curatedClassicTracks: ItunesTrack[] = [
  { trackName: 'Felicita', artistName: 'Al Bano & Romina Power', collectionName: 'Felicita', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 193000, releaseDate: '1982-01-01T00:00:00Z' },
  { trackName: 'Ci Sara', artistName: 'Al Bano & Romina Power', collectionName: 'The Best of Al Bano & Romina Power', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 207000, releaseDate: '1984-01-01T00:00:00Z' },
  { trackName: 'Sempre Sempre', artistName: 'Al Bano & Romina Power', collectionName: 'The Best of Al Bano & Romina Power', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 238000, releaseDate: '1986-01-01T00:00:00Z' },
  { trackName: 'Somewhere Only We Know', artistName: 'Keane', collectionName: 'Hopes and Fears', primaryGenreName: 'Alternative', artworkUrl100: '', previewUrl: '', trackTimeMillis: 237000, releaseDate: '2004-01-01T00:00:00Z' },
  { trackName: "Everybody's Changing", artistName: 'Keane', collectionName: 'Hopes and Fears', primaryGenreName: 'Alternative', artworkUrl100: '', previewUrl: '', trackTimeMillis: 216000, releaseDate: '2004-01-01T00:00:00Z' },
  { trackName: 'This Is the Last Time', artistName: 'Keane', collectionName: 'Hopes and Fears', primaryGenreName: 'Alternative', artworkUrl100: '', previewUrl: '', trackTimeMillis: 209000, releaseDate: '2004-01-01T00:00:00Z' },
  { trackName: 'Crystal Ball', artistName: 'Keane', collectionName: 'Under the Iron Sea', primaryGenreName: 'Alternative', artworkUrl100: '', previewUrl: '', trackTimeMillis: 233000, releaseDate: '2006-01-01T00:00:00Z' },
  { trackName: 'Is It Any Wonder?', artistName: 'Keane', collectionName: 'Under the Iron Sea', primaryGenreName: 'Alternative', artworkUrl100: '', previewUrl: '', trackTimeMillis: 186000, releaseDate: '2006-01-01T00:00:00Z' },
  { trackName: 'Lamento Boliviano', artistName: 'Los Enanitos Verdes', collectionName: 'Big Bang', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 224000, releaseDate: '1994-01-01T00:00:00Z' },
  { trackName: 'La Muralla Verde', artistName: 'Los Enanitos Verdes', collectionName: 'Contrarreloj', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 160000, releaseDate: '1986-01-01T00:00:00Z' },
  { trackName: 'Tu Carcel', artistName: 'Los Enanitos Verdes', collectionName: 'Habitaciones Extranas', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 216000, releaseDate: '1987-01-01T00:00:00Z' },
  { trackName: 'Eterna Soledad', artistName: 'Los Enanitos Verdes', collectionName: 'Guerra Gaucha', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 252000, releaseDate: '1996-01-01T00:00:00Z' },
  { trackName: 'Mariposa Traicionera', artistName: 'Mana', collectionName: 'Revolucion de Amor', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 264000, releaseDate: '2002-01-01T00:00:00Z' },
  { trackName: 'Rayando el Sol', artistName: 'Mana', collectionName: 'Falta Amor', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 250000, releaseDate: '1990-01-01T00:00:00Z' },
  { trackName: 'Vivir Sin Aire', artistName: 'Mana', collectionName: 'Donde Jugaran los Ninos', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 291000, releaseDate: '1992-01-01T00:00:00Z' },
  { trackName: 'En Cambio No', artistName: 'Laura Pausini', collectionName: 'Primavera Anticipada', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 237000, releaseDate: '2008-01-01T00:00:00Z' },
  { trackName: 'La Soledad', artistName: 'Laura Pausini', collectionName: 'Laura Pausini', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 236000, releaseDate: '1993-01-01T00:00:00Z' },
  { trackName: 'Se Fue', artistName: 'Laura Pausini', collectionName: 'Laura Pausini', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 254000, releaseDate: '1993-01-01T00:00:00Z' },
  { trackName: 'Persiana Americana', artistName: 'Soda Stereo', collectionName: 'Signos', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 293000, releaseDate: '1986-01-01T00:00:00Z' },
  { trackName: 'De Musica Ligera', artistName: 'Soda Stereo', collectionName: 'Cancion Animal', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 213000, releaseDate: '1990-01-01T00:00:00Z' },
  { trackName: 'Tren al Sur', artistName: 'Los Prisioneros', collectionName: 'Corazones', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 320000, releaseDate: '1990-01-01T00:00:00Z' },
  { trackName: 'El Duelo', artistName: 'La Ley', collectionName: 'Invisible', primaryGenreName: 'Rock y Alternativo', artworkUrl100: '', previewUrl: '', trackTimeMillis: 322000, releaseDate: '1995-01-01T00:00:00Z' }
];

const fallbackTracks: ItunesTrack[] = [
  { trackName: 'Blinding Lights', artistName: 'The Weeknd', collectionName: 'After Hours', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 200000 },
  { trackName: 'As It Was', artistName: 'Harry Styles', collectionName: "Harry's House", primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 167000 },
  { trackName: 'Anti-Hero', artistName: 'Taylor Swift', collectionName: 'Midnights', primaryGenreName: 'Pop', artworkUrl100: '', previewUrl: '', trackTimeMillis: 200000 }
];

function normalizeCatalogKey(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function artwork(url?: string) {
  return (url || '').replace('100x100bb', '600x600bb').replace('60x60bb', '600x600bb');
}

function generatedCover(label: string) {
  const text = normalizeCatalogKey(label || 'Harmony');
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hueA = hash % 360;
  const hueB = (hueA + 42 + (hash % 80)) % 360;
  return `linear-gradient(135deg, hsl(${hueA} 72% 34%), #1A2127 48%, hsl(${hueB} 84% 42%))`;
}

function duration(ms?: number) {
  const total = Math.max(1, Math.round((ms || 180000) / 1000));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

async function fetchTracksForArtist(term: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = 'https://itunes.apple.com/search?entity=song&limit=30&term=' + encodeURIComponent(term);
    const response = await fetch(url, { signal: controller.signal });
    const data = await response.json();
    return (data.results || [])
      .filter((track: ItunesTrack) => track.trackName && track.artistName && track.collectionName)
      .map((track: ItunesTrack) => ({ ...track, artworkUrl100: artwork(track.artworkUrl100 || track.artworkUrl60) }));
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function seed() {
  const version = await get<{ value: string }>('SELECT value FROM meta WHERE key = ?', ['catalogVersion']).catch(() => undefined);
  if (version?.value === catalogVersion) return;

  const tracks: ItunesTrack[] = [];
  const batchSize = 8;
  for (let i = 0; i < seedTerms.length; i += batchSize) {
    const batch = seedTerms.slice(i, i + batchSize);
    const settled = await Promise.allSettled(batch.map(fetchTracksForArtist));
    tracks.push(...settled.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])));
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  tracks.push(...curatedClassicTracks);
  const existingCount = await get<{ count: number }>('SELECT COUNT(*) as count FROM songs').catch(() => ({ count: 0 }));
  if (tracks.length < 25 && (existingCount?.count || 0) > 25) {
    await run('UPDATE meta SET value = ? WHERE key = ?', [catalogVersion, 'catalogVersion']).catch(() => undefined);
    return;
  }

  await run('DROP TABLE IF EXISTS songs');
  await run('DROP TABLE IF EXISTS artists');
  await run('DROP TABLE IF EXISTS albums');
  await run('DROP TABLE IF EXISTS playlists');
  await run('DROP TABLE IF EXISTS favorites');
  await run('DROP TABLE IF EXISTS history');
  await run('DROP TABLE IF EXISTS meta');

  await run('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)');
  await run('CREATE TABLE songs (id INTEGER PRIMARY KEY, title TEXT, artist TEXT, album TEXT, duration TEXT, cover TEXT, plays INTEGER, mood TEXT, previewUrl TEXT, artworkUrl TEXT)');
  await run('CREATE TABLE artists (id INTEGER PRIMARY KEY, name TEXT, genre TEXT, image TEXT, followers TEXT)');
  await run('CREATE TABLE albums (id INTEGER PRIMARY KEY, title TEXT, artist TEXT, cover TEXT, year INTEGER)');
  await run('CREATE TABLE playlists (id INTEGER PRIMARY KEY, name TEXT, description TEXT, cover TEXT, tracks INTEGER)');
  await run('CREATE TABLE favorites (song_id INTEGER PRIMARY KEY)');
  await run('CREATE TABLE history (id INTEGER PRIMARY KEY AUTOINCREMENT, song_id INTEGER, played_at TEXT)');

  const unique = new Map<string, ItunesTrack>();
  for (const track of (tracks.length >= 25 ? tracks : fallbackTracks)) {
    const key = (String(track.artistName) + '::' + String(track.collectionName) + '::' + String(track.trackName)).toLowerCase();
    if (!unique.has(key)) unique.set(key, track);
  }

  const artistMap = new Map<string, { genre: string; image: string; count: number }>();
  const albumMap = new Map<string, { title: string; artist: string; cover: string; year: number; count: number }>();

  await run('BEGIN TRANSACTION');
  let songId = 1;
  for (const track of unique.values()) {
    const artist = track.artistName || 'Unknown Artist';
    const album = track.collectionName || 'Single';
    const cover = artwork(track.artworkUrl100 || track.artworkUrl60) || generatedCover(`${artist} ${album} ${track.trackName || ''}`);
    const genre = track.primaryGenreName || 'Music';
    const year = track.releaseDate ? Number(track.releaseDate.slice(0, 4)) || 2024 : 2024;
    artistMap.set(artist, {
      genre,
      image: artistMap.get(artist)?.image || cover,
      count: (artistMap.get(artist)?.count || 0) + 1
    });
    const albumKey = normalizeCatalogKey(artist) + '::' + normalizeCatalogKey(album);
    albumMap.set(albumKey, {
      title: albumMap.get(albumKey)?.title || album,
      artist,
      cover: albumMap.get(albumKey)?.cover || cover,
      year,
      count: (albumMap.get(albumKey)?.count || 0) + 1
    });
    await run('INSERT INTO songs (id,title,artist,album,duration,cover,plays,mood,previewUrl,artworkUrl) VALUES (?,?,?,?,?,?,?,?,?,?)', [
      songId,
      track.trackName,
      artist,
      album,
      duration(track.trackTimeMillis),
      cover,
      1000000000 - songId * 2517,
      genre,
      track.previewUrl || '',
      cover
    ]);
    songId += 1;
  }

  let artistId = 1;
  for (const [name, artist] of [...artistMap.entries()]
    .filter(([, artist]) => artist.count >= minimumVisibleArtistSongs)
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))) {
    await run('INSERT INTO artists (id,name,genre,image,followers) VALUES (?,?,?,?,?)', [artistId, name, artist.genre, artist.image || generatedCover(name), String(artist.count) + ' canciones']);
    artistId += 1;
  }

  let albumId = 1;
  for (const [, album] of [...albumMap.entries()].sort((a, b) => b[1].year - a[1].year || a[1].artist.localeCompare(b[1].artist) || a[1].title.localeCompare(b[1].title))) {
    await run('INSERT INTO albums (id,title,artist,cover,year) VALUES (?,?,?,?,?)', [albumId, album.title, album.artist, album.cover || generatedCover(`${album.artist} ${album.title}`), album.year]);
    albumId += 1;
  }

  const firstCover = [...artistMap.values()].find((artist) => artist.image)?.image || generatedCover('Harmony');
  const playlists = [
    ['Harmony Hits', 'Canciones destacadas para empezar a escuchar.', firstCover, 80],
    ['Pop Mix', 'Pop, R&B y dance para escuchar seguido.', firstCover, 60],
    ['Latin Mix', 'Seleccion latina con pop y urbano.', firstCover, 60],
    ['Rock & Indie', 'Guitarras, alternativo y clasicos.', firstCover, 50],
    ['Focus', 'Canciones suaves para concentrarte.', firstCover, 45]
  ];
  for (const [index, playlist] of playlists.entries()) {
    await run('INSERT INTO playlists (id,name,description,cover,tracks) VALUES (?,?,?,?,?)', [index + 1, ...playlist]);
  }
  await run('INSERT INTO favorites (song_id) SELECT id FROM songs ORDER BY id LIMIT 8');
  await run("INSERT INTO history (song_id, played_at) SELECT id, datetime('now') FROM songs ORDER BY id LIMIT 5");
  await run('INSERT INTO meta (key, value) VALUES (?, ?)', ['catalogVersion', catalogVersion]);
  await run('COMMIT');
}

const auth: express.RequestHandler = (req, _res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token && token !== 'demo-token') jwt.verify(token, jwtSecret);
  next();
};

const songSelect = 'SELECT songs.*, favorites.song_id IS NOT NULL AS favorite FROM songs LEFT JOIN favorites ON favorites.song_id = songs.id';

app.get('/api/bootstrap', auth, async (_req, res) => {
  await seed();
  const [songs, artists, albums, playlists, favorites, history] = await Promise.all([
    all(songSelect + ' ORDER BY plays DESC'),
    all('SELECT * FROM artists ORDER BY id ASC'),
    all('SELECT * FROM albums ORDER BY year DESC, id ASC'),
    all('SELECT * FROM playlists ORDER BY id ASC'),
    all(songSelect + ' WHERE favorites.song_id IS NOT NULL ORDER BY songs.id ASC'),
    all(songSelect + ' JOIN history ON history.song_id = songs.id ORDER BY history.played_at DESC LIMIT 12')
  ]);
  res.json({ songs, artists, albums, playlists, favorites, history, recommendations: songs.slice(0, 24) });
});

app.get('/api/itunes/search', auth, async (req, res) => {
  const term = String(req.query.term || '').trim();
  if (!term) return res.json({ results: [] });
  try {
    const url = 'https://itunes.apple.com/search?entity=song&limit=12&term=' + encodeURIComponent(term);
    const response = await fetch(url);
    const data = await response.json();
    res.json(data);
  } catch {
    res.json({ results: [] });
  }
});

app.get('/api/search', auth, async (req, res) => {
  const q = '%' + String(req.query.q || '') + '%';
  const [songs, artists, albums] = await Promise.all([
    all(songSelect + ' WHERE title LIKE ? OR artist LIKE ? OR album LIKE ? OR mood LIKE ? ORDER BY plays DESC', [q, q, q, q]),
    all('SELECT * FROM artists WHERE name LIKE ? OR genre LIKE ? ORDER BY id ASC', [q, q]),
    all('SELECT * FROM albums WHERE title LIKE ? OR artist LIKE ? ORDER BY year DESC', [q, q])
  ]);
  res.json({ songs, artists, albums });
});

app.post('/api/playlists', auth, async (req, res) => {
  const coverRow = await get<{ cover: string }>('SELECT cover FROM songs ORDER BY RANDOM() LIMIT 1');
  const result = await run('INSERT INTO playlists (name, description, cover, tracks) VALUES (?,?,?,0)', [req.body.name, req.body.description, coverRow?.cover || generatedCover(req.body.name || 'Playlist'), 0]);
  const playlist = await get('SELECT * FROM playlists WHERE id = ?', [result.lastID]);
  res.status(201).json(playlist);
});

app.put('/api/playlists/:id', auth, async (req, res) => {
  await run('UPDATE playlists SET name = ?, description = ? WHERE id = ?', [req.body.name, req.body.description, req.params.id]);
  res.json(await get('SELECT * FROM playlists WHERE id = ?', [req.params.id]));
});

app.delete('/api/playlists/:id', auth, async (req, res) => {
  await run('DELETE FROM playlists WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

app.post('/api/favorites/:songId', auth, async (req, res) => {
  const id = Number(req.params.songId);
  const exists = await get('SELECT song_id FROM favorites WHERE song_id = ?', [id]);
  exists ? await run('DELETE FROM favorites WHERE song_id = ?', [id]) : await run('INSERT INTO favorites (song_id) VALUES (?)', [id]);
  res.json({ favorite: !exists });
});

app.post('/api/history/:songId', auth, async (req, res) => {
  await run("INSERT INTO history (song_id, played_at) VALUES (?, datetime('now'))", [req.params.songId]);
  res.status(201).end();
});

const clientDist = path.join(process.cwd(), 'dist');
const indexHtml = path.join(clientDist, 'index.html');
app.use(express.static(clientDist));
app.get('*', (_req, res) => {
  if (!fs.existsSync(indexHtml)) {
    res.status(503).send('Harmony todavia no genero el frontend. Ejecuta pnpm run build y vuelve a iniciar.');
    return;
  }
  res.sendFile(indexHtml);
});

seed().then(() => {
  app.listen(port, '0.0.0.0', () => console.log('Harmony listo en puerto ' + port));
});



