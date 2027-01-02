// Foods, servings and steps in the app's language, with the app in Urdu (FR-7.8, FR-7.9, FR-7.11).
import { render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FoodRow } from '@/food/FoodRow';
import { SYSTEM } from '@/food/keys';
import { useFoodName } from '@/food/queries';
import { Text } from '@/components/Text';
import { inLanguage } from '@/i18n/names';
import { biryani } from '@/testing/mock-api';

jest.mock('@/i18n/language', () => ({
  ...jest.requireActual<object>('@/i18n/language'),
  language: 'ur',
}));

const food = { ...biryani, nameUr: 'چکن بریانی' };

function Names() {
  const name = useFoodName();
  return (
    <>
      <Text>{name(food.id, food.name)}</Text>
      <Text>{name('own', "Nani's biryani")}</Text>
    </>
  );
}

const show = (children: React.ReactElement) => {
  const client = new QueryClient();
  client.setQueryData(SYSTEM, { version: '1', foods: [{ ...food, aliases: [] }], checkedAt: 0 });
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
};

it('shows the Urdu name first and the English one next to it', async () => {
  const start = { servingId: null, quantity: null, grams: 100 };
  await show(
    <FoodRow food={food} start={start} onOpen={jest.fn()} onAdd={jest.fn()} adding={false} />,
  );
  expect(screen.getByLabelText('چکن بریانی')).toBeVisible();
  expect(screen.getByText(biryani.name)).toBeVisible();
});

it('finds the Urdu name of what was eaten, and keeps a name the user typed', async () => {
  await show(<Names />);
  expect(screen.getByText('چکن بریانی')).toBeVisible();
  expect(screen.getByText("Nani's biryani")).toBeVisible();
});

it('knows servings and plans, and leaves other names alone', () => {
  expect(inLanguage('1 plate')).toBe('1 پلیٹ');
  expect(inLanguage('Full body A')).toBe('پورا جسم A');
  expect(inLanguage('My plan')).toBe('My plan');
});
