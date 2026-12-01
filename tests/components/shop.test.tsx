import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Shop from '../../app/shop';
import { Avatar } from '../../src/components/ui/Avatar';
import { createDefaultSave } from '../../src/services/migrationService';
import { usePlayerStore } from '../../src/store/playerStore';
import { NOW } from '../helpers/profiles';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() } }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderShop = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Shop />
    </SafeAreaProvider>,
  );

function setCoins(coins: number) {
  const save = createDefaultSave(NOW);
  save.profile.coins = coins;
  usePlayerStore.setState({ save, status: 'ready' });
}

describe('Shop screen', () => {
  it('has exactly three categories', async () => {
    setCoins(0);
    await renderShop();
    expect(screen.getByTestId('shop-tab-upgrades')).toBeTruthy();
    expect(screen.getByTestId('shop-tab-avatar')).toBeTruthy();
    expect(screen.getByTestId('shop-tab-theme')).toBeTruthy();
    expect(screen.queryByText('Mascots')).toBeNull();
    expect(screen.queryByText('Trails')).toBeNull();
  });

  it('shows tier, next benefit and price, and buys one tier per tap', async () => {
    setCoins(150);
    await renderShop();
    expect(screen.getAllByText('Tier 0/10 · next: ×1.1 (+10%)')).toHaveLength(2);
    await fireEvent.press(screen.getByTestId('buy-xpBoost'));
    expect(usePlayerStore.getState().save.profile.upgrades.xpBoost).toBe(1);
    expect(usePlayerStore.getState().save.profile.coins).toBe(50);
    expect(screen.getByText('Tier 1/10 · next: ×1.2 (+10%)')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('buy-xpBoost')); // 175 > 50 coins
    expect(usePlayerStore.getState().save.profile.upgrades.xpBoost).toBe(1);
    expect(screen.getByText('Not enough coins yet: play a round or two!')).toBeTruthy();
  });

  it('lists avatars with owned, purchasable and locked states', async () => {
    setCoins(1000);
    await renderShop();
    await fireEvent.press(screen.getByTestId('shop-tab-avatar'));
    expect(screen.getByTestId('equip-avatar.spark')).toBeTruthy();
    expect(screen.getByTestId('locked-avatar.giant')).toBeTruthy(); // achievement exclusive: no price
    expect(screen.queryByTestId('buy-avatar.giant')).toBeNull();
    expect(screen.getByTestId('locked-avatar.owl')).toBeTruthy(); // level reward
    expect(screen.getByTestId('locked-avatar.crown')).toBeTruthy(); // min level 15
    await fireEvent.press(screen.getByTestId('buy-avatar.comet'));
    const p = usePlayerStore.getState().save.profile;
    expect(p.unlockedItems).toContain('avatar.comet');
    expect(p.equipped.avatar).toBe('avatar.comet'); // bought = equipped, no confirmation
  });

  it('buys and equips a theme', async () => {
    setCoins(1000);
    await renderShop();
    await fireEvent.press(screen.getByTestId('shop-tab-theme'));
    await fireEvent.press(screen.getByTestId('buy-theme.aurora'));
    expect(usePlayerStore.getState().save.profile.equipped.theme).toBe('theme.aurora');
  });
});

describe('Avatar', () => {
  it('renders bundled SVG art or a placeholder when art is missing', async () => {
    await render(
      <>
        <Avatar avatarId="avatar.spark" size={40} />
        <Avatar avatarId="avatar.owl" size={40} />
        <Avatar avatarId="unknown.id" size={40} />
      </>,
    );
    expect(screen.getByText('O')).toBeTruthy(); // Owl placeholder initial
    expect(screen.getAllByLabelText('Spark avatar')).toHaveLength(2); // unknown falls back to default
  });
});
