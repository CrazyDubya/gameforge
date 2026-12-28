import { useEffect } from 'preact/hooks';
import { Link, useLocation } from 'wouter-preact';
import { loadAchievements, readyCount } from '@/stores/achievementStore';
import { loadStories, newsCount } from '@/stores/storyStore';
import { lateLoans, loadDeals } from '@/stores/dealStore';
import { dronesBack, loadHangar } from '@/stores/droneStore';
import { activeCharacterId } from '@/stores/authStore';
import styles from './Navigation.module.css';

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: '◈', description: 'Overview' },
  { path: '/missions', label: 'Missions', icon: '◎', description: 'Jobs & contracts' },
  { path: '/people', label: 'People', icon: '☉', description: 'Talks & stories' },
  { path: '/combat', label: 'Combat', icon: '✕', description: 'Fights & first aid' },
  { path: '/algorithm', label: 'Algorithm', icon: '◇', description: 'AI handler' },
  { path: '/character', label: 'Character', icon: '◉', description: 'Stats & augments' },
  { path: '/inventory', label: 'Inventory', icon: '◫', description: 'Gear & drones' },
  { path: '/market', label: 'Market', icon: '¥', description: 'Shops & loans' },
  { path: '/factions', label: 'Factions', icon: '⬡', description: 'Alliances & rep' },
  { path: '/war', label: 'War', icon: '⚔', description: 'Faction conflicts' },
  { path: '/achievements', label: 'Achievements', icon: '★', description: 'Goals & rankings' },
] as const;

export function Navigation() {
  const [location] = useLocation();
  const characterId = activeCharacterId.value;
  useEffect(() => {
    loadAchievements();
    loadStories();
    loadDeals();
    loadHangar();
  }, [characterId]);

  // Pages inside a section, like /factions/:id, belong to it
  const isActive = (path: string) =>
    location === path || (path !== '/' && location.startsWith(`${path}/`));

  return (
    <nav class={styles.nav}>
      <ul class={styles.list}>
        {NAV_ITEMS.map((item) => (
          <li key={item.path} class={styles.item}>
            <Link
              href={item.path}
              class={`${styles.link} ${
                isActive(item.path) ? styles.active : ''
              }`}
            >
              <span class={styles.icon}>{item.icon}</span>
              <div class={styles.text}>
                <span class={styles.label}>
                  {item.label}
                  {item.path === '/achievements' && readyCount.value > 0 && (
                    <span class={styles.count} aria-label={`${readyCount.value} to claim`}>{readyCount.value}</span>
                  )}
                  {item.path === '/people' && newsCount.value > 0 && (
                    <span class={styles.count} aria-label={`${newsCount.value} want to talk`}>{newsCount.value}</span>
                  )}
                  {item.path === '/inventory' && dronesBack.value > 0 && (
                    <span class={styles.count} aria-label={`${dronesBack.value} drones back`}>{dronesBack.value}</span>
                  )}
                  {item.path === '/market' && lateLoans.value > 0 && (
                    <span class={`${styles.count} ${styles.alert}`} aria-label={`${lateLoans.value} late`}>{lateLoans.value}</span>
                  )}
                </span>
                <span class={styles.description}>{item.description}</span>
              </div>
              {isActive(item.path) && <span class={styles.indicator} />}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
