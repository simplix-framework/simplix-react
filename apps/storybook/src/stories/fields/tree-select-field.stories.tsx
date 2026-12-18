import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { TreeMultiSelectField, TreeSelectField, mergeTree } from "@simplix-react/ui";

interface TreeNode {
  id: string;
  name: string;
  children?: TreeNode[];
}

const sampleTree: TreeNode[] = [
  {
    id: "1",
    name: "Engineering",
    children: [
      {
        id: "1-1",
        name: "Frontend",
        children: [
          { id: "1-1-1", name: "React Team" },
          { id: "1-1-2", name: "Vue Team" },
        ],
      },
      {
        id: "1-2",
        name: "Backend",
        children: [
          { id: "1-2-1", name: "API Team" },
          { id: "1-2-2", name: "Infrastructure" },
        ],
      },
    ],
  },
  {
    id: "2",
    name: "Design",
    children: [
      { id: "2-1", name: "UX Research" },
      { id: "2-2", name: "Visual Design" },
    ],
  },
  {
    id: "3",
    name: "Marketing",
    children: [
      { id: "3-1", name: "Content" },
      { id: "3-2", name: "Growth" },
    ],
  },
];

const meta = {
  title: "Fields/Form/TreeSelectField",
  component: TreeSelectField,
  tags: ["autodocs"],
  args: {
    value: null,
    onChange: () => {},
    treeData: [],
  },
  argTypes: {
    layout: {
      control: "select",
      options: ["top", "left", "inline", "hidden"],
    },
    size: {
      control: "select",
      options: ["sm", "md", "lg"],
    },
  },
} satisfies Meta<typeof TreeSelectField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>(args.value ?? null);
    return (
      <TreeSelectField<TreeNode>
        {...args}
        treeData={sampleTree}
        value={value}
        onChange={setValue}
      />
    );
  },
  args: {
    label: "Department",
    value: null,
    placeholder: "Select a department",
  },
};

export const WithValue: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>("1-1-1");
    return (
      <TreeSelectField<TreeNode>
        {...args}
        treeData={sampleTree}
        value={value}
        onChange={setValue}
      />
    );
  },
  args: {
    label: "Department",
  },
};

export const WithDisabledItem: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>(null);
    return (
      <TreeSelectField<TreeNode>
        {...args}
        treeData={sampleTree}
        value={value}
        onChange={setValue}
        disabledItemId="1-2"
      />
    );
  },
  args: {
    label: "Department",
    description: "Backend and its children are disabled",
  },
};

export const WithError: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>(null);
    return (
      <TreeSelectField<TreeNode>
        {...args}
        treeData={sampleTree}
        value={value}
        onChange={setValue}
      />
    );
  },
  args: {
    label: "Department",
    error: "Please select a department",
  },
};

export const Required: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>(null);
    return (
      <TreeSelectField<TreeNode>
        {...args}
        treeData={sampleTree}
        value={value}
        onChange={setValue}
      />
    );
  },
  args: {
    label: "Department",
    required: true,
  },
};

export const Disabled: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>("2-1");
    return (
      <TreeSelectField<TreeNode>
        {...args}
        treeData={sampleTree}
        value={value}
        onChange={setValue}
      />
    );
  },
  args: {
    label: "Department",
    disabled: true,
  },
};

export const Loading: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>(null);
    return (
      <TreeSelectField<TreeNode>
        {...args}
        treeData={[]}
        isLoading={true}
        value={value}
        onChange={setValue}
      />
    );
  },
  args: {
    label: "Department",
  },
};

// ── Organizations and staff in one tree ──

interface Organization {
  id: string;
  name: string;
  children?: Organization[];
}

interface Person {
  id: string;
  name: string;
  position: string;
  orgId: string;
  /** Why the person cannot be picked now, when they cannot. */
  reason?: string;
}

interface DirectoryNode {
  id: string;
  name: string;
  kind: "org" | "staff";
  reason?: string;
  children: DirectoryNode[];
}

const organizations: Organization[] = [
  {
    id: "hq",
    name: "Head office",
    children: [
      { id: "sales", name: "Sales", children: [{ id: "s1", name: "Sales 1" }, { id: "s2", name: "Sales 2" }] },
      { id: "ops", name: "Operations", children: [{ id: "hr", name: "People" }, { id: "ga", name: "General affairs" }, { id: "sec", name: "Security" }] },
    ],
  },
];

const people: Person[] = [
  { id: "u1", name: "Minjun Kim", position: "Lead", orgId: "s1" },
  { id: "u2", name: "Seoyeon Lee", position: "Manager", orgId: "s1" },
  { id: "u3", name: "Jiho Park", position: "Associate", orgId: "s1" },
  { id: "u4", name: "Sua Choi", position: "Lead", orgId: "s2" },
  { id: "u5", name: "Doyun Jung", position: "Associate", orgId: "s2", reason: "No mail or message channel" },
  { id: "u6", name: "Haeun Kang", position: "Director", orgId: "sales" },
  { id: "u7", name: "Chaewon Oh", position: "Lead", orgId: "hr" },
  { id: "u8", name: "Taeyun Kwon", position: "Security lead", orgId: "sec" },
  { id: "u9", name: "Minseo Hwang", position: "Associate", orgId: "sec" },
  { id: "u10", name: "Dohyun Bae", position: "Associate", orgId: "sec", reason: "Account suspended" },
];

// The organizations are folders; the people hang under the organization they belong to.
const directory = mergeTree<Organization, Person, DirectoryNode>(organizations, people, {
  getGroupId: (org) => org.id,
  getChildren: (org) => org.children,
  groupOf: (person) => person.orgId,
  toGroupNode: (org, children) => ({ id: org.id, name: org.name, kind: "org", children }),
  toItemNode: (person) => ({ id: person.id, name: `${person.name} · ${person.position}`, kind: "staff", reason: person.reason, children: [] }),
});

function FolderGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

function PersonGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

const directoryRules = {
  getIcon: (node: DirectoryNode) => (node.kind === "org" ? <FolderGlyph /> : <PersonGlyph />),
  isBranch: (node: DirectoryNode) => node.kind === "org",
  getDisabledReason: (node: DirectoryNode) => node.reason,
};

/** One person picked from the directory: organizations only open. */
export const OrganizationsAndStaff: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string | null>(null);
    // A centred story sizes to its content; the field takes a form column's width.
    return (
      <div style={{ width: 420 }}>
        <TreeSelectField<DirectoryNode>
          {...args}
          treeData={directory}
          value={value}
          onChange={setValue}
          {...directoryRules}
          isSelectable={(node) => node.kind === "staff"}
        />
      </div>
    );
  },
  args: {
    label: "Host",
    placeholder: "Pick a person",
  },
};

/**
 * Up to five recipients picked from the directory. Checking an organization picks every person
 * under it who can be picked; only people are stored, and a fully picked organization reads as
 * one chip with its count.
 */
export const OrganizationsAndStaffMultiple: Story = {
  render: (args) => {
    const [value, setValue] = React.useState<string[]>([]);
    return (
      // A centred story sizes to its content; the field takes a form column's width.
      <div style={{ width: 420 }}>
        <TreeMultiSelectField<DirectoryNode>
          label={args.label}
          treeData={directory}
          value={value}
          onChange={setValue}
          {...directoryRules}
          selectionMode="leaf-cascade"
          maxCount={5}
          getChipLabel={(node, count) => (count === undefined ? node.name : `${node.name} ${count}`)}
        />
      </div>
    );
  },
  args: {
    label: "Recipients",
  },
};
