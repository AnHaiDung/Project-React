import React, { useEffect, useMemo, useState } from 'react';
import {Layout, Card, DatePicker, Row, Col, Empty, Spin, Select, Input, Button, message, Space, Modal, InputNumber,
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import axios from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { type RootState } from '../store/store';
import { setUser } from '../features/userSlice';
import { setUsers } from '../features/usersSlice';
import { CloseCircleOutlined } from '@ant-design/icons';
import edit from '../assets/icon/edit.png';

const { Content } = Layout;
const { Option } = Select;

type MasterCategory = {
  id: number;
  name: string;
  imageUrl?: string;
  status?: boolean; 
};

type UserCategory = {
  id: number;
  categoryId: number;
  budget: number;
  Transactions: number;
  Note: string;
};

type MonthlyCategory = {
  id: number;
  month: string;
  total?: number;
  categories: UserCategory[];
};

type User = {
  id: number;
  fullname: string;
  email: string;
  monthlyCategories: MonthlyCategory[];
};

export default function CategoryUsers() {
  const user = useSelector((s: RootState) => s.user.user) as User | null;
  const dispatch = useDispatch();

  const [selectedMonth, setSelectedMonth] = useState<Dayjs>(dayjs());
  const [masterCats, setMasterCats] = useState<MasterCategory[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedMasterId, setSelectedMasterId] = useState<number | null>(null);
  const [budgetInput, setBudgetInput] = useState<string>('');

  // Modal states
  const [editVisible, setEditVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [currentItem, setCurrentItem] = useState<{
    id: number;
    name: string;
    budget: number;
    categoryId: number;
  } | null>(null);
  const [editBudget, setEditBudget] = useState<number>(0);
  const [editCategoryId, setEditCategoryId] = useState<number | null>(null);

  const apiUsers = 'http://localhost:3000/users';
  const apiCategory = 'http://localhost:3000/category';

  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        setLoading(true);
        const res = await axios.get<MasterCategory[]>(apiCategory);
        if (!ignore) setMasterCats(res.data || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
    return () => {
      ignore = true;
    };
  }, []);

  const monthBlock = useMemo(() => {
    if (!user?.monthlyCategories?.length) return undefined;
    const ym = selectedMonth.format('YYYY-MM');
    return user.monthlyCategories.find((m) => dayjs(m.month).format('YYYY-MM') === ym);
  }, [user, selectedMonth]);

  const monthRemaining = useMemo(() => {
    return monthBlock?.total ?? 0;
  }, [monthBlock]);

  const items = useMemo(() => {
    if (!monthBlock) return [];
    return (monthBlock.categories || []).map((cat) => {
      const meta = masterCats.find((m) => m.id === cat.categoryId);
      return {
        id: cat.id,
        cardKey: `${monthBlock.id}-${cat.id}`,
        name: meta?.name ?? `Danh mục #${cat.categoryId}`,
        imageUrl: meta?.imageUrl,
        budget: cat.budget,
        categoryId: cat.categoryId,
      };
    });
  }, [monthBlock, masterCats]);

  const selectableOptions = useMemo(
    () => masterCats.filter((m) => m.status === true),
    [masterCats]
  );

  const handleAddCategory = async () => {
    if (!user) return;
    const cid = Number(selectedMasterId);
    const budget = Number(budgetInput);

    if (!cid) {
      message.error('Vui lòng chọn tên danh mục!');
      return;
    }
    if (!budget || budget <= 0) {
      message.error('Vui lòng nhập budget hợp lệ!');
      return;
    }

    try {
      const ym = selectedMonth.format('YYYY-MM');
      const monthISO = selectedMonth.format('YYYY-MM-DD');

      let updatedUser: User = { ...user };
      const existing = user.monthlyCategories?.find(
        (m) => dayjs(m.month).format('YYYY-MM') === ym
      );

      if (existing) {
        const nextId =
          existing.categories && existing.categories.length > 0
            ? Math.max(...existing.categories.map((c) => c.id || 0)) + 1
            : 1;

        const newCat: UserCategory = {
          id: nextId,
          categoryId: cid,
          budget,
          Transactions: 0,
          Note: '',
        };

        const updatedMonths = user.monthlyCategories.map((m) =>
          m.id === existing.id
            ? {
                ...m,
                categories: [...(m.categories || []), newCat],
                total: m.total,
              }
            : m
        );

        updatedUser = { ...user, monthlyCategories: updatedMonths };
      } else {
        const nextMonthId = user.monthlyCategories?.length
          ? Math.max(...user.monthlyCategories.map((m) => m.id)) + 1
          : 1;

        const newMonth: MonthlyCategory = {
          id: nextMonthId,
          month: monthISO,
          total: 0,
          categories: [
            {
              id: 1,
              categoryId: cid,
              budget,
              Transactions: 0,
              Note: '',
            },
          ],
        };

        updatedUser = {
          ...user,
          monthlyCategories: [...(user.monthlyCategories || []), newMonth],
        };
      }

      await axios.put(`${apiUsers}/${user.id}`, updatedUser);

      const res = await axios.get(apiUsers);
      dispatch(setUser(updatedUser));
      dispatch(setUsers(res.data));

      setSelectedMasterId(null);
      setBudgetInput('');
      message.success('Đã thêm danh mục cho tháng này!');
    } catch (e) {
      console.error(e);
      message.error('Thêm danh mục thất bại!');
    }
  };

  const openDeleteModal = (itemId: number, name: string) => {
    const found = items.find((i) => i.id === itemId);
    setCurrentItem({
      id: itemId,
      name,
      budget: found?.budget ?? 0,
      categoryId: found?.categoryId ?? 0,
    });
    setDeleteVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (!currentItem) return;
    await handleDeleteItem(currentItem.id);
    setDeleteVisible(false);
    setCurrentItem(null);
  };

  const handleDeleteItem = async (categoryItemId: number) => {
    if (!user || !monthBlock) return;
    try {
      const updatedMonths = user.monthlyCategories.map((m) => {
        if (m.id !== monthBlock.id) return m;
        return {
          ...m,
          total: m.total,
          categories: (m.categories || []).filter((c) => c.id !== categoryItemId),
        };
      });

      const updatedUser: User = { ...user, monthlyCategories: updatedMonths };
      await axios.put(`${apiUsers}/${user.id}`, updatedUser);

      const res = await axios.get(apiUsers);
      dispatch(setUser(updatedUser));
      dispatch(setUsers(res.data));
      message.success('Đã xóa danh mục.');
    } catch (e) {
      console.error(e);
      message.error('Xóa thất bại!');
    }
  };

  const openEditModal = (itemId: number) => {
    const found = items.find((i) => i.id === itemId);
    if (!found) return;
    setCurrentItem({
      id: found.id,
      name: found.name,
      budget: Number(found.budget) || 0,
      categoryId: found.categoryId,
    });
    setEditBudget(Number(found.budget) || 0);
    setEditCategoryId(found.categoryId);
    setEditVisible(true);
  };

  const handleConfirmEdit = async () => {
    if (!user || !monthBlock || !currentItem) return;
    if (!editCategoryId) {
      message.error('Vui lòng chọn danh mục!');
      return;
    }
    if (editBudget <= 0) {
      message.error('Budget phải > 0');
      return;
    }
    try {
      const updatedMonths = user.monthlyCategories.map((m) => {
        if (m.id !== monthBlock.id) return m;
        return {
          ...m,
          categories: (m.categories || []).map((c) =>
            c.id === currentItem.id
              ? {
                  ...c,
                  categoryId: editCategoryId,
                  budget: editBudget,
                }
              : c
          ),
          total: m.total,
        };
      });

      const updatedUser: User = { ...user, monthlyCategories: updatedMonths };
      await axios.put(`${apiUsers}/${user.id}`, updatedUser);

      const res = await axios.get(apiUsers);
      dispatch(setUser(updatedUser));
      dispatch(setUsers(res.data));

      setEditVisible(false);
      setCurrentItem(null);
      message.success('Đã cập nhật danh mục.');
    } catch (e) {
      console.error(e);
      message.error('Cập nhật thất bại!');
    }
  };

  return (
    <Layout>
      <Layout>
        <Header />
        <Layout style={{ padding: 24, background: '#f0f2f5' }}>
          <Sidebar />
          <Content>
            <div
              style={{
                marginBottom: 16,
                backgroundColor: '#4F46E5',
                width: '50%',
                padding: 15,
                color: 'white',
                borderRadius: 10,
                paddingLeft: '13%',
                marginLeft: '25%',
              }}
            >
              <h2 style={{ fontSize: 24 }}>🎯 Kiểm soát chi tiêu thông minh</h2>
              <p style={{ paddingLeft: 27 }}>
                Theo dõi ngân sách và thu chi hằng tháng dễ dàng
              </p>
            </div>
            <p style={{ fontSize: '30px', padding: '10px', paddingLeft: '37%' }}>
              📊 Quản Lý Tài Chính Cá Nhân
            </p>

            <Card style={{ width: '50%', marginLeft: '25%' }}>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontSize: 20, marginBottom: 8 }}>Số tiền còn lại</p>
                <h3 style={{ color: '#52c41a', fontSize: 22 }}>
                  {monthRemaining.toLocaleString()} VND
                </h3>
              </div>
            </Card>
            <br />

            <Card style={{ paddingLeft: '16%', width: '50%', marginLeft: '25%' }}>
              📅 Chọn tháng:&nbsp;
              <DatePicker
                picker="month"
                format="MMMM YYYY"
                value={selectedMonth}
                onChange={(d) => setSelectedMonth(d || dayjs())}
              />
            </Card>
            <br />

            <Card style={{ width: '50%', marginLeft: '25%' }}>
              <div style={{ marginBottom: 12, fontWeight: 600 }}>
                Quản lý danh mục (Theo tháng)
              </div>
              <Space wrap>
                <Select
                  placeholder="Tên danh mục"
                  value={selectedMasterId ?? undefined}
                  style={{ minWidth: 220 }}
                  onChange={(v) => setSelectedMasterId(Number(v))}
                  allowClear
                >
                  {selectableOptions.map((opt) => (
                    <Option key={opt.id} value={opt.id}>
                      {opt.name}
                    </Option>
                  ))}
                </Select>

                <Input
                  type="number"
                  placeholder="Giới hạn (VND)"
                  style={{ width: 180 }}
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  min={0}
                />

                <Button type="primary" onClick={handleAddCategory}>
                  Thêm danh mục
                </Button>
              </Space>
            </Card>
            <br />

            <Card style={{ width: '50%', marginLeft: '25%' }}>
              {loading ? (
                <div style={{ textAlign: 'center', padding: 32 }}>
                  <Spin />
                </div>
              ) : !monthBlock || items.length === 0 ? (
                <Empty description="Không có danh mục cho tháng này" />
              ) : (
                <Row gutter={[16, 16]}>
                  {items.map((it) => (
                    <Col key={it.cardKey} xs={24} sm={12} md={8} lg={6}>
                      <Card hoverable style={{ position: 'relative' }}>
                        <Button
                          type="text"
                          icon={<CloseCircleOutlined />}
                          aria-label="Xóa"
                          style={{ position: 'absolute', right: 4, top: 4 }}
                          onClick={() => openDeleteModal(it.id, it.name)}
                        />
                        <button
                          aria-label="Sửa"
                          onClick={() => openEditModal(it.id)}
                          style={{
                            position: 'absolute',
                            right: 6,
                            top: 36,
                            border: 'none',
                            background: 'transparent',
                            padding: 0,
                            cursor: 'pointer',
                          }}
                        >
                          <img
                            src={edit}
                            alt="Sửa"
                            style={{ width: 18, height: 18, opacity: 0.85 }}
                          />
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 8,
                              overflow: 'hidden',
                              background: '#f5f5f5',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {it.imageUrl ? (
                              <img
                                src={it.imageUrl}
                                alt={it.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <span style={{ fontSize: 18 }}>💸</span>
                            )}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600 }}>{it.name}</div>
                            <div style={{ opacity: 0.7 }}>
                              {Number(it.budget).toLocaleString()} VND
                            </div>
                          </div>
                        </div>
                      </Card>
                    </Col>
                  ))}
                </Row>
              )}
            </Card>
            <Modal
              title={`Sửa danh mục${currentItem ? `: ${currentItem.name}` : ''}`}
              open={editVisible}
              onOk={handleConfirmEdit}
              onCancel={() => {
                setEditVisible(false);
                setCurrentItem(null);
              }}
              okText="Lưu"
              cancelText="Hủy"
            >
              <Space direction="vertical" style={{ width: '100%' }}>
                <label>Danh mục</label>
                <Select
                  value={editCategoryId ?? undefined}
                  onChange={(v) => setEditCategoryId(Number(v))}
                  placeholder="Chọn danh mục"
                  style={{ width: '100%' }}
                >
                  {selectableOptions.map((opt) => (
                    <Option key={opt.id} value={opt.id}>
                      {opt.name}
                    </Option>
                  ))}
                </Select>

                <label>Budget (VND)</label>
                <InputNumber
                  style={{ width: '100%' }}
                  min={1}
                  value={editBudget}
                  onChange={(v) => setEditBudget(Number(v) || 0)}
                />
              </Space>
            </Modal>

            {/* DELETE MODAL */}
            <Modal
              title="Xóa danh mục"
              open={deleteVisible}
              onOk={handleConfirmDelete}
              onCancel={() => {
                setDeleteVisible(false);
                setCurrentItem(null);
              }}
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
            >
              <p>
                {currentItem
                  ? `Bạn chắc chắn muốn xóa “${currentItem.name}”? Hành động này không thể hoàn tác.`
                  : 'Bạn chắc chắn muốn xóa danh mục này?'}
              </p>
            </Modal>
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
}
