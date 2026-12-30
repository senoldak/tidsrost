// Diğer üç sitenin imzalı yazı tarihleri: derlemede çekilen yerel dosya (git dışı), yoksa commit'li yedek.
const dosyalar = import.meta.glob<{ sider?: Record<string, string[]> }>('../data/yazar-aktivite*.json', { eager: true, import: 'default' });

export default dosyalar['../data/yazar-aktivite.yerel.json'] ?? dosyalar['../data/yazar-aktivite.json'] ?? {};
