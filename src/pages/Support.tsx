import React from 'react';
import { HelpCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';

const Support: React.FC = () => {
  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center gap-2">
        <HelpCircle className="h-8 w-8" />
        <h1 className="text-3xl font-bold">Support & Help</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Help Center</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            For support, please contact the system administrator.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Support;

