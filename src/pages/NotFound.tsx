import { Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error('404 Error: User attempted to access non-existent route:', location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="text-center space-y-3">
        <h1 className="text-4xl font-bold">404</h1>
        <p className="text-base text-muted-foreground">Page not found</p>
        <Link to="/" className="inline-block text-sm font-medium text-primary underline hover:opacity-80">
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
