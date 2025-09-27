import { useTheme } from 'next-themes';
import { SunIcon, MoonIcon } from 'lucide-react';
import * as Switch from '@radix-ui/react-switch';

export const ThemeToggle = () => {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center space-x-2">
      <SunIcon className="h-4 w-4 text-muted-foreground" />
      <Switch.Root
        className="relative h-6 w-11 cursor-pointer rounded-full bg-muted outline-none data-[state=checked]:bg-primary"
        checked={theme === 'dark'}
        onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
      >
        <Switch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-background transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[22px]" />
      </Switch.Root>
      <MoonIcon className="h-4 w-4 text-muted-foreground" />
    </div>
  );
};

export default ThemeToggle;