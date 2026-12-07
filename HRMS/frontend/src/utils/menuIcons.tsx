import React from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  Calendar,
  Clock,
  Code2,
  Coins,
  Database,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GitCommitHorizontal,
  Globe2,
  Layers,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';

export const MENU_ICON_OPTIONS: { value: string; label: string }[] = [
  { value: 'LayoutDashboard', label: 'Dashboard Grid' },
  { value: 'Users', label: 'Users / Employees' },
  { value: 'UserPlus', label: 'User Onboarding' },
  { value: 'UserCheck', label: 'Staff Verification' },
  { value: 'Building2', label: 'Company / Branch' },
  { value: 'Briefcase', label: 'Business Unit / Portfolio' },
  { value: 'Calculator', label: 'Calculator / Payroll / Rates' },
  { value: 'Coins', label: 'Finance / Currency' },
  { value: 'Clock', label: 'Attendance / Shift Clock' },
  { value: 'Calendar', label: 'Leave / Schedule Calendar' },
  { value: 'FileSpreadsheet', label: 'Spreadsheet / Bulk Import' },
  { value: 'FileCheck2', label: 'Documents & Compliance' },
  { value: 'FileText', label: 'Letters / Reports' },
  { value: 'BarChart3', label: 'Analytics & Charts' },
  { value: 'Code2', label: 'Development / Engineering' },
  { value: 'FolderKanban', label: 'Menu / Workspace Board' },
  { value: 'Layers', label: 'Common UI Controls' },
  { value: 'GitCommitHorizontal', label: 'Release Timeline' },
  { value: 'ShieldCheck', label: 'Audit & Security' },
  { value: 'Database', label: 'Database Registry' },
  { value: 'Settings', label: 'Settings Gear' },
  { value: 'BookOpen', label: 'User Manual / Docs' },
  { value: 'Globe2', label: 'Global / Regional' },
  { value: 'Award', label: 'Appraisals / Recognition' },
  { value: 'Sparkles', label: 'Custom Feature' },
];

export function renderDynamicIcon(iconName?: string | null, size = 16): React.ReactNode {
  switch (iconName) {
    case 'LayoutDashboard': return <LayoutDashboard size={size} />;
    case 'Users': return <Users size={size} />;
    case 'UserPlus': return <UserPlus size={size} />;
    case 'UserCheck': return <UserCheck size={size} />;
    case 'Building2': return <Building2 size={size} />;
    case 'Briefcase': return <Briefcase size={size} />;
    case 'Calculator': return <Calculator size={size} />;
    case 'Coins': return <Coins size={size} />;
    case 'Clock': return <Clock size={size} />;
    case 'Calendar': return <Calendar size={size} />;
    case 'FileSpreadsheet': return <FileSpreadsheet size={size} />;
    case 'FileCheck2': return <FileCheck2 size={size} />;
    case 'FileText': return <FileText size={size} />;
    case 'BarChart3': return <BarChart3 size={size} />;
    case 'Code2': return <Code2 size={size} />;
    case 'FolderKanban': return <FolderKanban size={size} />;
    case 'Layers': return <Layers size={size} />;
    case 'GitCommitHorizontal': return <GitCommitHorizontal size={size} />;
    case 'ShieldCheck': return <ShieldCheck size={size} />;
    case 'Database': return <Database size={size} />;
    case 'Settings': return <Settings size={size} />;
    case 'BookOpen': return <BookOpen size={size} />;
    case 'Globe2': return <Globe2 size={size} />;
    case 'Award': return <Award size={size} />;
    case 'Sparkles': return <Sparkles size={size} />;
    default: return <FolderKanban size={size} />;
  }
}
