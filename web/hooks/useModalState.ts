import { useState } from "react";

interface Status {
  id: string;
  name: string;
  displayName: string;
  message: string;
  isActive: boolean;
}

/**
 * Custom hook for managing modal states and form data
 */
export function useModalState() {
  // Modal visibility states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Form states
  const [selectedStatus, setSelectedStatus] = useState("");
  const [customMessage, setCustomMessage] = useState("");

  // Current items being edited or deleted
  const [editingStatus, setEditingStatus] = useState<Status | null>(null);
  const [deletingStatus, setDeletingStatus] = useState<Status | null>(null);

  // Error states
  const [createError, setCreateError] = useState("");
  const [editError, setEditError] = useState("");

  // Loading states
  const [createLoading, setCreateLoading] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  /**
   * Opens the create modal with clean state
   */
  const openCreateModal = () => {
    setCreateError("");
    setSelectedStatus("");
    setCustomMessage("");
    setShowCreateModal(true);
  };

  /**
   * Opens the edit modal with the selected status pre-filled
   */
  const openEditModal = (status: Status) => {
    setEditingStatus(status);
    setSelectedStatus(status.name);
    setCustomMessage(status.message);
    setEditError("");
    setShowEditModal(true);
  };

  /**
   * Opens the delete confirmation modal
   */
  const openDeleteModal = (status: Status) => {
    setDeletingStatus(status);
    setShowDeleteModal(true);
  };

  /**
   * Closes all modals and resets state
   */
  const closeModals = () => {
    setShowCreateModal(false);
    setShowEditModal(false);
    setShowDeleteModal(false);
    setEditingStatus(null);
    setDeletingStatus(null);
    setSelectedStatus("");
    setCustomMessage("");
    setCreateError("");
    setEditError("");
  };

  /**
   * Closes create modal and resets create state
   */
  const closeCreateModal = () => {
    setShowCreateModal(false);
    setSelectedStatus("");
    setCustomMessage("");
    setCreateError("");
  };

  /**
   * Closes edit modal and resets edit state
   */
  const closeEditModal = () => {
    setShowEditModal(false);
    setEditingStatus(null);
    setSelectedStatus("");
    setCustomMessage("");
    setEditError("");
  };

  /**
   * Closes delete modal and resets delete state
   */
  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setDeletingStatus(null);
  };

  return {
    // Modal states
    showCreateModal,
    showEditModal,
    showDeleteModal,
    
    // Form states
    selectedStatus,
    customMessage,
    editingStatus,
    deletingStatus,
    
    // Error states
    createError,
    editError,
    
    // Loading states
    createLoading,
    editLoading,
    deleteLoading,
    
    // Actions
    openCreateModal,
    openEditModal,
    openDeleteModal,
    closeModals,
    closeCreateModal,
    closeEditModal,
    closeDeleteModal,
    
    // Form setters
    setSelectedStatus,
    setCustomMessage,
    setCreateError,
    setEditError,
    
    // Loading setters
    setCreateLoading,
    setEditLoading,
    setDeleteLoading,
  };
}