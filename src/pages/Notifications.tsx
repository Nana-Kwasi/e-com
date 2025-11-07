import React from 'react';
import { Bell } from 'lucide-react';
import { Card, CardContent } from '../components/ui/card';

const Notifications: React.FC = () => {
  return (
    <div className="p-8 space-y-6">
      <h1 className="text-3xl font-bold">Notifications</h1>
      <Card>
        <CardContent className="p-12 text-center">
          <Bell className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">No notifications</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Notifications;

