import React from 'react';

import { LoaderCircle } from '../icons';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { withCardStateProvider } from './ctx';

const LoadingContainer = ({ children }: { children: React.ReactNode }) => (
  <div className='tern:flex tern:flex-col tern:items-center tern:justify-center tern:py-8'>{children}</div>
);

export const LoadingCard = withCardStateProvider(() => {
  return (
    <div className='tern:relative tern:flex tern:justify-center tern:p-6 tern:md:p-10'>
      <div className='tern:w-full tern:max-w-sm'>
        <Card className='tern:w-full tern:max-w-md'>
          <CardHeader className='tern:space-y-1 tern:text-center'>
            <CardTitle>Loading</CardTitle>
          </CardHeader>
          <CardContent>
            <LoadingContainer>
              <LoaderCircle className='tern:text-muted-foreground tern:h-8 tern:w-8 tern:animate-spin' />
            </LoadingContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
});
