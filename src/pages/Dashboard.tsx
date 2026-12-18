import React, { useState, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Layout/Sidebar';
import Header from '@/components/Layout/Header';
import DashboardOverview from '@/components/Dashboard/DashboardOverview';
import CasesTab from '@/components/Cases/CasesTab';
import CustomersTab from '@/components/Customers/CustomersTab';
import ReportsTab from '@/components/Reports/ReportsTab';
import ManageUsersTab from '@/components/Users/ManageUsersTab';
import CompanyDetailsTab from '@/components/Reports/CompanyDetailsTab';
import AddressVerificationTab from '@/components/AddressVerification/AddressVerificationTab';
import DocumentCollectionTab from '@/components/DocumentCollection/DocumentCollectionTab';
import DocumentScannerTab from '@/components/DocumentScanner/DocumentScannerTab';
import AuditLogTab from '@/components/AuditLog/AuditLogTab';
import VendorsTab from '@/components/Vendors/VendorsTab';
import VendorCasesTab from '@/components/Vendors/VendorCasesTab';
import VendorTeamTab from '@/components/Vendors/VendorTeamTab';
import VendorAnalyticsTab from '@/components/Vendors/VendorAnalyticsTab';
import ContractsTab from '@/components/Contracts/ContractsTab';
import TrackerTab from '@/components/Tracker/TrackerTab';

// The open page is remembered for this browser tab (per user), so a refresh
// comes back to it instead of the dashboard.
const savedTabKey = (u: any) => `zella.activeTab.${u?.id || u?._id || u?.email || ''}`;
// Pages that need details passed from another page can't be restored alone.
const NOT_RESTORED = ['company-details'];
const readSavedTab = (u: any) => {
  try { const t = sessionStorage.getItem(savedTabKey(u)); return t && !NOT_RESTORED.includes(t) ? t : null; } catch { return null; }
};
// Saved only when the page really changes (never on load), so a reload can't
// overwrite the remembered page with the default one.
const saveTab = (u: any, tab: string) => {
  if (!u) return;
  try { sessionStorage.setItem(savedTabKey(u), tab); } catch { /* storage unavailable: nothing to remember */ }
};

const Dashboard: React.FC = () => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');

  // Picking a page in the sidebar drops any page another screen asked for,
  // so a refresh doesn't jump back to that one.
  const changeTab = (tab: string) => {
    setActiveTab(tab);
    saveTab(user, tab);
    if (location.state?.activeTab) navigate(location.pathname, { replace: true, state: null });
  };
  const [casesPageIndex, setCasesPageIndex] = useState<number | undefined>(undefined);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const saved = user ? readSavedTab(user) : null;
    if (location.state?.activeTab) {
      setActiveTab(location.state.activeTab);
      saveTab(user, location.state.activeTab);
    } else if (saved) {
      setActiveTab(saved);
    } else if (user?.role === 'customer') {
      // Customer users should default to the customers tab
      setActiveTab('datahub');
    } else if (user?.role === 'vendor' || user?.role === 'vendor-member') {
      // Vendor users land on their "My Cases" view
      setActiveTab('my-cases');
    }

    // Update cases page index from navigation state
    if (location.state?.pageIndex !== undefined) {
      setCasesPageIndex(location.state.pageIndex);
    }
  }, [location.state, user]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const renderContent = () => {
    // Check if we're viewing company details
    if (activeTab === 'company-details') {
      return <CompanyDetailsTab onBack={() => changeTab('reports')} />;
    }

    switch (activeTab) {
      case 'dashboard':
        return <DashboardOverview />;
      case 'digilocker':
        return <CasesTab pageIndex={casesPageIndex} />;
      case 'datahub':
        return <CustomersTab />;
      case 'digital-address-verification':
        return <AddressVerificationTab mode="digital" />;
      case 'vendor-address-verification':
        return <AddressVerificationTab mode="vendor" />;
      case 'document-collection':
        return (
          <DocumentCollectionTab
            initialSelectedCompanyId={location.state?.selectedCompanyId}
            initialSelectedCompanyName={location.state?.selectedCompanyName}
          />
        );
      case 'document-scanner':
        return <DocumentScannerTab />;
      case 'tracker':
        return <TrackerTab />;
      case 'reports':
        return <ReportsTab />;
      case 'audit-logs':
        return user?.role === 'super-admin' ? <AuditLogTab /> : <DashboardOverview />;
      case 'contracts':
        return user?.role === 'super-admin' ? <ContractsTab /> : <DashboardOverview />;
      case 'vendors':
        return user?.role === 'super-admin' ? <VendorsTab /> : <DashboardOverview />;
      case 'vendor-analytics':
        return user?.role === 'super-admin'
          ? <VendorAnalyticsTab />
          : <DashboardOverview />;
      case 'my-cases':
        return (user?.role === 'vendor' || user?.role === 'vendor-member')
          ? <VendorCasesTab />
          : <DashboardOverview />;
      case 'team':
        return user?.role === 'vendor' ? <VendorTeamTab /> : <DashboardOverview />;
      case 'manage-users':
        return <ManageUsersTab />;
      default:
        return <DashboardOverview />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onTabChange={changeTab}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 p-6 overflow-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default Dashboard;