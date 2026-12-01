import { fireEvent, render, screen } from '@testing-library/react-native';
import { CurrentWord } from '../../src/components/game/CurrentWord';
import { ConfirmModal } from '../../src/components/ui/Modal';
import { parseBoard } from '../../src/engine/boardGenerator';
import { solveBoard } from '../../src/engine/boardSolver';
import { loadBundledDictionary } from '../../src/dictionary/dictionaryService';
import { useGameStore } from '../../src/store/gameStore';
import { colors } from '../../src/theme/colors';

describe('ConfirmModal', () => {
  it('requires an explicit confirmation', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(
      <ConfirmModal
        visible
        title="Reset all progress?"
        message="This cannot be undone."
        confirmLabel="Reset"
        destructive
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByText('Reset all progress?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('confirm-button'));
    expect(onConfirm).toHaveBeenCalled();
  });
});

describe('CurrentWord', () => {
  beforeAll(() => {
    const board = parseBoard('CATS/DOGE/QUITA/HERB');
    useGameStore.getState().startGame('zen', {
      generated: {
        board,
        solution: solveBoard(board, loadBundledDictionary().trie),
        quality: {} as never,
        attempts: 1,
        elapsedMs: 0,
      },
    });
  });

  it('shows the live word in upper case and tints valid words', async () => {
    useGameStore.getState().setCurrentWord('cat');
    await render(<CurrentWord />);
    const node = screen.getByTestId('current-word');
    expect(node).toHaveTextContent('CAT');
    const style = Array.isArray(node.props.style) ? Object.assign({}, ...node.props.style.flat()) : node.props.style;
    expect(style.color).toBe(colors.accent);
  });

  it('uses the neutral colour for non-words', async () => {
    useGameStore.getState().setCurrentWord('cg');
    await render(<CurrentWord />);
    const node = screen.getByTestId('current-word');
    const style = Object.assign({}, ...[node.props.style].flat(3));
    expect(style.color).toBe(colors.text);
  });
});
