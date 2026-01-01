import React from 'react';
import { Background1999 } from './Background1999';
import { BackgroundZZZ } from './BackgroundZZZ';
import { BackgroundOctopath } from './BackgroundOctopath';

interface ThemeBackgroundProps {
    theme: string;
}

export const ThemeBackground: React.FC<ThemeBackgroundProps> = ({ theme }) => {
    switch (theme) {
        case '1999':
            return <Background1999 />;
        case 'zzz':
            return <BackgroundZZZ />;
        case 'octopath':
            return <BackgroundOctopath />;
        default:
            return null;
    }
};
