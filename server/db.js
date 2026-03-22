import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = process.env.PLANNER_DB_PATH || path.join(__dirname, 'planner.db')
const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    date TEXT NOT NULL,
    priority INTEGER DEFAULT 2,
    category_id INTEGER,
    completed INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    remind_at TEXT,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime')),
    recurring_rule_id INTEGER,
    generated_for_date TEXT,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS task_tags (
    task_id INTEGER NOT NULL, tag_id INTEGER NOT NULL,
    PRIMARY KEY (task_id, tag_id),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS subtasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    completed INTEGER DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    content TEXT DEFAULT '',
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS habit_records (
    habit_id INTEGER NOT NULL, date TEXT NOT NULL,
    PRIMARY KEY (habit_id, date),
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS template_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    priority INTEGER DEFAULT 2,
    category_id INTEGER,
    sort_order INTEGER DEFAULT 0,
    FOREIGN KEY (template_id) REFERENCES templates(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS countdowns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    target_date TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#8B5CF6',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS inbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS pomodoro_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER,
    duration INTEGER NOT NULL,
    started_at TEXT NOT NULL,
    completed_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS task_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS recurring_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    priority INTEGER DEFAULT 2,
    category_id INTEGER,
    frequency TEXT NOT NULL DEFAULT 'daily',
    interval_value INTEGER DEFAULT 1,
    week_days TEXT DEFAULT '[]',
    month_day INTEGER,
    start_date TEXT NOT NULL,
    end_date TEXT,
    remind_at TEXT,
    due_time TEXT,
    urgent INTEGER DEFAULT 0,
    tag_ids TEXT DEFAULT '[]',
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS quotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    author TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    description TEXT DEFAULT '',
    color TEXT DEFAULT '#8B5CF6',
    completed INTEGER DEFAULT 0,
    completed_at TEXT,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS bucket_list (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT DEFAULT '其他',
    description TEXT DEFAULT '',
    completed INTEGER DEFAULT 0,
    completed_at TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS time_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    description TEXT DEFAULT '',
    duration INTEGER NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,
    color TEXT DEFAULT '#8B5CF6',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#8B5CF6',
    description TEXT DEFAULT '',
    archived INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS sticky_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#FEF08A',
    pos_x REAL DEFAULT 0,
    pos_y REAL DEFAULT 0,
    width REAL DEFAULT 200,
    height REAL DEFAULT 150,
    view TEXT DEFAULT 'widget',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE TABLE IF NOT EXISTS xp_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount INTEGER NOT NULL,
    reason TEXT NOT NULL,
    task_id INTEGER,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks(date);
`)

// Migrations
const cols = db.prepare("PRAGMA table_info(tasks)").all()
if (!cols.find(c => c.name === 'sort_order')) db.exec('ALTER TABLE tasks ADD COLUMN sort_order INTEGER DEFAULT 0')
if (!cols.find(c => c.name === 'remind_at')) db.exec('ALTER TABLE tasks ADD COLUMN remind_at TEXT')
if (!cols.find(c => c.name === 'due_time')) db.exec('ALTER TABLE tasks ADD COLUMN due_time TEXT')
if (!cols.find(c => c.name === 'urgent')) db.exec('ALTER TABLE tasks ADD COLUMN urgent INTEGER DEFAULT 0')
if (!cols.find(c => c.name === 'time_spent')) db.exec('ALTER TABLE tasks ADD COLUMN time_spent INTEGER DEFAULT 0')
if (!cols.find(c => c.name === 'completed_at')) db.exec('ALTER TABLE tasks ADD COLUMN completed_at TEXT')
if (!cols.find(c => c.name === 'deleted_at')) db.exec('ALTER TABLE tasks ADD COLUMN deleted_at TEXT')
if (!cols.find(c => c.name === 'end_date')) db.exec('ALTER TABLE tasks ADD COLUMN end_date TEXT')
if (!cols.find(c => c.name === 'pinned')) db.exec('ALTER TABLE tasks ADD COLUMN pinned INTEGER DEFAULT 0')
if (!cols.find(c => c.name === 'status')) db.exec("ALTER TABLE tasks ADD COLUMN status TEXT DEFAULT 'todo'")
if (!cols.find(c => c.name === 'start_time')) db.exec('ALTER TABLE tasks ADD COLUMN start_time TEXT')
if (!cols.find(c => c.name === 'end_time')) db.exec('ALTER TABLE tasks ADD COLUMN end_time TEXT')
if (!cols.find(c => c.name === 'estimated_time')) db.exec('ALTER TABLE tasks ADD COLUMN estimated_time INTEGER DEFAULT 0')
if (!cols.find(c => c.name === 'recurring_rule_id')) db.exec('ALTER TABLE tasks ADD COLUMN recurring_rule_id INTEGER')
if (!cols.find(c => c.name === 'generated_for_date')) db.exec('ALTER TABLE tasks ADD COLUMN generated_for_date TEXT')
if (!cols.find(c => c.name === 'project_id')) db.exec('ALTER TABLE tasks ADD COLUMN project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL')
if (!cols.find(c => c.name === 'flag_color')) db.exec('ALTER TABLE tasks ADD COLUMN flag_color TEXT')

db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_recurring_generation
  ON tasks(recurring_rule_id, generated_for_date)
  WHERE recurring_rule_id IS NOT NULL AND generated_for_date IS NOT NULL AND deleted_at IS NULL;
`)

// Quotes category migration
const quoteCols = db.prepare("PRAGMA table_info(quotes)").all()
if (!quoteCols.find(c => c.name === 'category')) db.exec("ALTER TABLE quotes ADD COLUMN category TEXT DEFAULT '其他'")

const count = db.prepare('SELECT COUNT(*) as count FROM categories').get()
if (count.count === 0) {
  const ins = db.prepare('INSERT INTO categories (name, color) VALUES (?, ?)')
  for (const [n, c] of [['工作','#3B82F6'],['学习','#10B981'],['生活','#F59E0B'],['健康','#EF4444'],['其他','#6B7280']]) ins.run(n, c)
}

const quoteCount = db.prepare('SELECT COUNT(*) as count FROM quotes').get()
if (quoteCount.count === 0) {
  const qIns = db.prepare('INSERT INTO quotes (text, author) VALUES (?, ?)')
  for (const [t, a] of [
    ['千里之行，始于足下。','老子'],['不积跬步，无以至千里；不积小流，无以成江海。','荀子'],
    ['业精于勤，荒于嬉；行成于思，毁于随。','韩愈'],['天行健，君子以自强不息。','《周易》'],
    ['宝剑锋从磨砺出，梅花香自苦寒来。','佚名'],['世上无难事，只怕有心人。','谚语'],
    ['学而不思则罔，思而不学则殆。','孔子'],['路漫漫其修远兮，吾将上下而求索。','屈原'],
    ['博学之，审问之，慎思之，明辨之，笃行之。','《中庸》'],['三军可夺帅也，匹夫不可夺志也。','孔子'],
    ['一寸光阴一寸金，寸金难买寸光阴。','谚语'],['黑发不知勤学早，白首方悔读书迟。','颜真卿'],
    ['书山有路勤为径，学海无涯苦作舟。','韩愈'],['天生我材必有用，千金散尽还复来。','李白'],
    ['长风破浪会有时，直挂云帆济沧海。','李白'],['生于忧患，死于安乐。','孟子'],
    ['志当存高远。','诸葛亮'],['少壮不努力，老大徒伤悲。','《汉乐府》'],
    ['锲而不舍，金石可镂。','荀子'],['己所不欲，勿施于人。','孔子'],
    ['知之者不如好之者，好之者不如乐之者。','孔子'],['凡事预则立，不预则废。','《礼记》'],
    ['临渊羡鱼，不如退而结网。','《汉书》'],['尺有所短，寸有所长。','屈原'],
    ['人生自古谁无死，留取丹心照汗青。','文天祥'],['穷则独善其身，达则兼善天下。','孟子'],
    ['海纳百川，有容乃大；壁立千仞，无欲则刚。','林则徐'],['吾生也有涯，而知也无涯。','庄子'],
    ['纸上得来终觉浅，绝知此事要躬行。','陆游'],['读万卷书，行万里路。','刘彝'],
  ]) qIns.run(t, a)
}

export default db
export function closeDb() {
  if (db.open) db.close()
}
export { dbPath }
