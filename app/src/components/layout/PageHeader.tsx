import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbItem as BreadcrumbItemComp,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { useBreadcrumbs } from '@/hooks/useBreadcrumbs';

interface BreadcrumbItem {
  label: string;
  path?: string;
  icon?: LucideIcon;
}

interface PageHeaderProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  badge?: string;
  actions?: React.ReactNode;
  shortcuts?: string;
  breadcrumbs?: BreadcrumbItem[];
  variant?: 'default' | 'sticky' | 'admin';
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  icon: Icon,
  badge,
  actions,
  shortcuts,
  breadcrumbs: breadcrumbsProp,
  variant = 'default',
  className = ''
}) => {
  const routeBreadcrumbs = useBreadcrumbs();
  const breadcrumbs = breadcrumbsProp ?? routeBreadcrumbs;

  const variantStyles = {
    default: '',
    sticky: 'sticky top-0 z-50',
    admin: '',
  };

  const paddingX = 'px-3 sm:px-4';
  const isAdminVariant = variant === 'admin';

  return (
    <header className={`border-b-2 border-foreground bg-background shrink-0 ${variantStyles[variant]} ${className}`}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className={`${paddingX} py-1.5 border-b border-border/50`}>
          <Breadcrumb>
            <BreadcrumbList className="text-xs text-muted-foreground gap-1 sm:gap-1.5 [&>li]:flex [&>li]:items-center">
              {breadcrumbs.map((crumb, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <BreadcrumbSeparator className="text-muted-foreground/70" />}
                  <BreadcrumbItemComp>
                    {crumb.path && i < breadcrumbs.length - 1 ? (
                      <BreadcrumbLink asChild>
                        <Link to={crumb.path} className="hover:text-foreground">
                          {crumb.label}
                        </Link>
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage className="text-foreground font-medium text-xs">
                        {crumb.label}
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItemComp>
                </React.Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      )}
      <div
        className={`flex items-center justify-between gap-4 ${paddingX} ${isAdminVariant ? 'min-h-16 py-4' : 'h-16'}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <div className={`border-2 border-foreground bg-primary flex items-center justify-center flex-shrink-0 ${isAdminVariant ? 'h-10 w-10' : 'h-8 w-8'}`}>
              <Icon className={`${isAdminVariant ? 'h-5 w-5' : 'h-4 w-4'} text-primary-foreground`} />
            </div>
          )}
          <div className="min-w-0">
            <h1 className={`font-bold text-foreground truncate ${isAdminVariant ? 'text-2xl' : 'text-lg sm:text-xl'}`}>
              {title}
              {badge && (
                <span className="ml-2 text-xs bg-primary text-primary-foreground px-2 py-0.5 border-2 border-foreground font-medium align-middle">
                  {badge}
                </span>
              )}
            </h1>
            <p className={`text-muted-foreground truncate ${isAdminVariant ? 'text-sm' : 'text-xs'}`}>
              {description}
            </p>
            {shortcuts && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {shortcuts}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end max-w-full">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
};
