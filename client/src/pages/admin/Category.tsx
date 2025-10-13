import React, { useEffect, useState } from 'react';
import { Table, Input, Row, Col, Tag, Button, Modal, Form, Upload, message, Space } from 'antd';
import { UploadOutlined, DeleteOutlined } from '@ant-design/icons';
import HeaderAdmin from '../../components/HeaderAdmin';
import SidebarAdmin from '../../components/SidebarAdmin';

const { Search } = Input;

interface Category {
  id: number;
  name: string;
  imageUrl: string;
  status: boolean;
}

export default function CategoryPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [filteredCategories, setFilteredCategories] = useState<Category[]>([]);
  const [searchText, setSearchText] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [imageUrlAdd, setImageUrlAdd] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [currentCategory, setCurrentCategory] = useState<Category | null>(null);
  const [imageUrlEdit, setImageUrlEdit] = useState<string | null>(null);
  const [addForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch('http://localhost:3000/category');
        const data = await res.json();
        setCategories(data);
      } catch (error) {
        console.error(error);
      }
    };
    fetchCategories();
  }, []);

  useEffect(() => {
    const filtered = categories.filter((c) =>
      c.name.toLowerCase().includes(searchText.toLowerCase())
    );
    setFilteredCategories(filtered);
  }, [searchText, categories]);

  const toggleStatus = async (record: Category) => {
    try {
      const updatedStatus = !record.status;
      const res = await fetch(`http://localhost:3000/category/${record.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: updatedStatus }),
      });
      if (!res.ok) throw new Error('Update failed');
      const updated = categories.map((c) =>
        c.id === record.id ? { ...c, status: updatedStatus } : c
      );
      setCategories(updated);
    } catch (error) {
      console.log(error);
    }
  };

  const handleUploadAdd = async (file: File) => {
    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'project');

    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/dzpyhb4rc/image/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      setImageUrlAdd(data.secure_url);
      message.success('Upload thành công!');
    } catch (error) {
      console.log(error);
      message.error('Upload thất bại!');
    } finally {
      setUploading(false);
    }
    return false; 
  };

  const handleUploadEdit = async (file: File) => {
    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'project');

    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/dzpyhb4rc/image/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      setImageUrlEdit(data.secure_url);
      message.success('Upload thành công!');
    } catch (error) {
      console.log(error);
      message.error('Upload thất bại!');
    } finally {
      setUploading(false);
    }
    return false;
  };

  const handleAddCategory = async () => {
    try {
      const values = await addForm.validateFields();
      if (!imageUrlAdd || imageUrlAdd === '') {
        message.error('Vui lòng upload ảnh!');
        return;
      }
      const maxId = categories.length > 0 ? Math.max(...categories.map(c => c.id)) : 0;
      const newCategory: Category = {
        id: maxId + 1,
        name: values.name,
        imageUrl: imageUrlAdd,
        status: true,
      };
      const res = await fetch('http://localhost:3000/category', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCategory),
      });
      if (!res.ok) throw new Error('Add failed');
      setCategories([...categories, newCategory]);
      message.success('Thêm category thành công!');
      setIsAddModalOpen(false);
      addForm.resetFields();
      setImageUrlAdd(null);
    } catch (error) {
      console.log(error);
    }
  };

  const openEditModal = (record: Category) => {
    setCurrentCategory(record);
    setImageUrlEdit(record.imageUrl); 
    editForm.setFieldsValue({ name: record.name });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    try {
      if (!currentCategory) return;
      const values = await editForm.validateFields();

      const finalImageUrl =
        imageUrlEdit !== null ? imageUrlEdit : currentCategory.imageUrl;

      const payload = {
        name: values.name,
        imageUrl: finalImageUrl,
      };

      const res = await fetch(`http://localhost:3000/category/${currentCategory.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Edit failed');

      const updated = categories.map((c) =>
        c.id === currentCategory.id ? { ...c, ...payload } : c
      );
      setCategories(updated);

      message.success('Cập nhật category thành công!');
      setIsEditModalOpen(false);
      setCurrentCategory(null);
      editForm.resetFields();
      setImageUrlEdit(null);
    } catch (error) {
      console.log(error);
    }
  };

  
  const handleDeleteAddImage = () => {
    setImageUrlAdd('');
    message.success('Đã xóa ảnh. Vui lòng upload ảnh khác trước khi thêm.');
  };

 
  const handleDeleteEditImage = () => {
    setImageUrlEdit(''); 
    message.success('Đã xóa ảnh tạm thời. Nhấn "Lưu thay đổi" để cập nhật.');
  };

  const columns = [
    {
      title: 'STT',
      dataIndex: 'id',
      key: 'id',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Image',
      dataIndex: 'imageUrl',
      key: 'imageUrl',
      render: (url: string) => <img src={url} alt="" style={{ width: 50, height: 50, objectFit: 'cover' }} />,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: boolean) =>
        status ? (
          <Tag color="green" style={{ borderRadius: '8px' }}>● Active</Tag>
        ) : (
          <Tag color="red" style={{ borderRadius: '8px' }}>● Deactivate</Tag>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      render: (_: any, record: Category) => (
        <Space>
          <Button
            type="primary"
            style={{ backgroundColor: '#FF9500', borderColor: '#FF9500'}}
            onClick={() => openEditModal(record)}
          >
            Edit
          </Button>

          <Button
            type="primary"
            danger={!record.status}
            style={{ backgroundColor: record.status ? '#ff4d4f' : '#52c41a' }}
            onClick={() => toggleStatus(record)}
          >
            {record.status ? 'Block' : 'UnBlock'}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <HeaderAdmin />
      <Row>
        <Col span={4}>
          <SidebarAdmin />
        </Col>
        <Col span={20} style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
            <Button
              type="primary"
              onClick={() => { setIsAddModalOpen(true); }}
              style={{ backgroundColor: '#4338CA' }}
            >
              Add Category
            </Button>
            <Search
              placeholder="Search by name..."
              onChange={(e) => setSearchText(e.target.value)}
              style={{ width: 300 }}
            />
          </div>

          <Table columns={columns} dataSource={filteredCategories} rowKey="id" pagination={{ pageSize: 8 }} />

          {/* Modal Add */}
          <Modal
            title="Add Category"
            open={isAddModalOpen}
            onCancel={() => { setIsAddModalOpen(false); addForm.resetFields(); setImageUrlAdd(null); }}
            onOk={handleAddCategory}
            confirmLoading={uploading}
            okText="Thêm"
            okButtonProps={{ style: { backgroundColor: '#FF9500', borderColor: '#FF9500' } }}
          >
            <Form form={addForm} layout="vertical">
              <Form.Item name="name" label="Category Name" rules={[{ required: true, message: 'Vui lòng nhập tên!' }]}>
                <Input />
              </Form.Item>

              <Form.Item label="Upload Image">
                <Upload beforeUpload={handleUploadAdd} showUploadList={false}>
                  <Button
                    icon={<UploadOutlined />}
                    style={{ backgroundColor: '#FF9500', borderColor: '#FF9500',width:"375%"}}
                    type="primary"
                  >
                    Upload ảnh
                  </Button>
                </Upload>
              </Form.Item>

             
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ flex: 1 }}>
                  {imageUrlAdd && imageUrlAdd !== '' ? (
                    <img
                      src={imageUrlAdd}
                      alt="preview"
                      style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }}
                    />
                  ) : (
                    <span style={{ color: '#888' }}>Chưa có ảnh</span>
                  )}
                </div>

                <div>
                  {imageUrlAdd && imageUrlAdd !== '' && (
                    <Button
                      danger
                      shape="circle"
                      icon={<DeleteOutlined />}
                      aria-label="Xóa ảnh"
                      title="Xóa ảnh"
                      onClick={handleDeleteAddImage}
                    />
                  )}
                </div>
              </div>
            </Form>
          </Modal>

          <Modal
            title="Edit Category"
            open={isEditModalOpen}
            onCancel={() => {
              setIsEditModalOpen(false);
              editForm.resetFields();
              setCurrentCategory(null);
              setImageUrlEdit(null);
            }}
            onOk={handleSaveEdit}
            confirmLoading={uploading}
            okText="Lưu thay đổi"
            okButtonProps={{ style: { backgroundColor: '#FF9500', borderColor: '#FF9500' } }}
          >
            <Form form={editForm} layout="vertical">
              <Form.Item name="name" label="Category Name" rules={[{ required: true, message: 'Vui lòng nhập tên!' }]}>
                <Input />
              </Form.Item>

              <Form.Item>
                <Upload beforeUpload={handleUploadEdit} showUploadList={false}>
                  <Button
                    icon={<UploadOutlined />}
                    style={{ backgroundColor: '#FF9500', borderColor: '#FF9500',width:"375%"}}
                    type="primary"
                  >
                    Upload ảnh
                  </Button>
                </Upload>
              </Form.Item>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ flex: 1 }}>
                  {imageUrlEdit === '' ? (
                    <span style={{ color: '#888' }}>Chưa có ảnh</span>
                  ) : imageUrlEdit ? (
                    <img
                      src={imageUrlEdit}
                      alt="preview"
                      style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }}
                    />
                  ) : currentCategory?.imageUrl ? (
                    <img
                      src={currentCategory.imageUrl}
                      alt="preview"
                      style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }}
                    />
                  ) : (
                    <span style={{ color: '#888' }}>Chưa có ảnh</span>
                  )}
                </div>

                <div>
                  {(
                    (imageUrlEdit && imageUrlEdit !== '') ||
                    (imageUrlEdit === null && !!currentCategory?.imageUrl)
                  ) && (
                    <Button
                      danger
                      shape="circle"
                      icon={<DeleteOutlined />}
                      aria-label="Xóa ảnh"
                      title="Xóa ảnh"
                      onClick={handleDeleteEditImage}
                    />
                  )}
                </div>
              </div>
            </Form>
          </Modal>
        </Col>
      </Row>
    </div>
  );
}
