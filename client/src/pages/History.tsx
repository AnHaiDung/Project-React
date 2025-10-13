import React, { useEffect, useMemo, useState } from 'react';
import {
  Layout, Card, DatePicker, Form, Input, Button, Select, Table, message, Popconfirm
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import axios from 'axios';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { useDispatch, useSelector } from 'react-redux';
import { type RootState } from '../store/store';
import { setUser } from '../features/userSlice';
import { setUsers } from '../features/usersSlice';
import trash from '../assets/icon/trash.png';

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
  Transactions: number; // mặc định = 0 khi tạo ở CategoryUsers
  Note: string;
};

type MonthlyCategory = {
  id: number;
  month: string;
  total: number;
  categories: UserCategory[];
};

type User = {
  id: number;
  fullname: string;
  email: string;
  password: string;
  phone: string;
  gender: boolean;
  status: boolean;
  monthlyCategories: MonthlyCategory[];
};

export default function History() {
  const user = useSelector((s: RootState) => s.user.user) as User | null;
  const dispatch = useDispatch();

  const [selectedMonth, setSelectedMonth] = useState<Dayjs>(dayjs());
  const [masterCats, setMasterCats] = useState<MasterCategory[]>([]);
  const [form] = Form.useForm<{ amount: number; categoryId: number; note: string }>();
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const apiUsers = 'http://localhost:3000/users';
  const apiCategory = 'http://localhost:3000/category';

  // lấy category master để hiển thị tên
  useEffect(() => {
    (async () => {
      try {
        const res = await axios.get<MasterCategory[]>(apiCategory);
        setMasterCats(res.data || []);
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  const monthBlock = useMemo(() => {
    if (!user?.monthlyCategories?.length) return undefined;
    const ym = selectedMonth.format('YYYY-MM');
    return user.monthlyCategories.find((m) => dayjs(m.month).format('YYYY-MM') === ym);
  }, [user, selectedMonth]);

  const monthRemaining = useMemo(() => monthBlock?.total ?? 0, [monthBlock]);

  // Lịch sử: chỉ hiển thị các item có Transactions > 0
  const tableData = useMemo(() => {
    const rows =
      monthBlock?.categories
        ?.filter((c) => c.Transactions > 0)
        .map((c) => {
          const meta = masterCats.find((m) => m.id === c.categoryId);
          return {
            key: String(c.id),
            id: c.id,
            categoryName: meta?.name ?? `Danh mục #${c.categoryId}`,
            amount: c.Transactions,
            note: c.Note,
          };
        }) || [];

    const filtered = rows.filter(
      (r) =>
        r.categoryName.toLowerCase().includes(search.toLowerCase()) ||
        r.note.toLowerCase().includes(search.toLowerCase())
    );

    const sorted = filtered.sort((a, b) =>
      sortOrder === 'asc' ? a.amount - b.amount : b.amount - a.amount
    );

    return sorted;
  }, [monthBlock, masterCats, search, sortOrder]);

  const onAdd = async (values: { amount: number; categoryId: number; note: string }) => {
    if (!user) return;
    const amount = Number(values.amount);
    if (!amount || amount <= 0) {
      alert('Vui lòng nhập số tiền hợp lệ!');
      return;
    }

    const ym = selectedMonth.format('YYYY-MM');
    const month = user.monthlyCategories?.find((m) => dayjs(m.month).format('YYYY-MM') === ym);
    if (!month) {
      alert('Chưa có danh mục trong tháng này. Hãy tạo ở trang Category trước!');
      return;
    }

    // danh mục gốc
    const baseItem = (month.categories || []).find((c) => c.categoryId === values.categoryId);
    if (!baseItem) {
      alert('Danh mục này chưa được tạo trong tháng.');
      return;
    }

    // tính tổng đã chi
    const spentSoFar = (month.categories || [])
      .filter((c) => c.categoryId === values.categoryId)
      .reduce((sum, c) => sum + (c.Transactions || 0), 0);

    const limit = Number(baseItem.budget || 0);
    if (spentSoFar + amount > limit) {
      const remain = Math.max(0, limit - spentSoFar);
      alert(`Vượt hạn mức! Chỉ còn ${remain.toLocaleString()} VND cho danh mục này.`);
      return;
    }

    try {
      const updatedMonths = user.monthlyCategories.map((m) => {
        if (dayjs(m.month).format('YYYY-MM') !== ym) return m;

        const newCategories = (m.categories || []).map((c) => {
          if (c.categoryId === values.categoryId && c.Transactions === 0) {
            return { ...c, Transactions: amount, Note: values.note || '' };
          }
          return c;
        });

        return {
          ...m,
          categories: newCategories,
          total: (m.total ?? 0) - amount,
        };
      });

      const updatedUser = { ...user, monthlyCategories: updatedMonths };
      await axios.put(`${apiUsers}/${user.id}`, updatedUser);
      const res = await axios.get(apiUsers);
      dispatch(setUser(updatedUser));
      dispatch(setUsers(res.data));

      form.resetFields();
      message.success('Đã thêm giao dịch và trừ vào tổng tháng!');
    } catch (e) {
      console.error(e);
      alert('Thêm giao dịch thất bại!');
    }
  };

  // Xóa giao dịch: đặt lại Transactions = 0, Note = ''
  const onDelete = async (rowId: number) => {
    if (!user || !monthBlock) return;
    try {
      const target = (monthBlock.categories || []).find((c) => c.id === rowId);
      const refund = Number(target?.Transactions || 0);

      const updatedMonths = user.monthlyCategories.map((m) => {
        if (m.id !== monthBlock.id) return m;
        return {
          ...m,
          total: (m.total ?? 0) + refund,
          categories: (m.categories || []).map((c) =>
            c.id === rowId ? { ...c, Transactions: 0, Note: '' } : c
          ),
        };
      });

      const updatedUser = { ...user, monthlyCategories: updatedMonths };
      await axios.put(`${apiUsers}/${user.id}`, updatedUser);
      const res = await axios.get(apiUsers);
      dispatch(setUser(updatedUser));
      dispatch(setUsers(res.data));

      message.success('Đã xóa giao dịch và hoàn lại tổng tháng!');
    } catch (e) {
      console.error(e);
      alert('Xóa giao dịch thất bại!');
    }
  };

  const columns = [
    {
      title: 'STT',
      dataIndex: 'id',
      width: 80,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      render: (_: any, __: any, index: number) => index + 1,
    },
    { title: 'Category', dataIndex: 'categoryName' },
    {
      title: 'Transactions',
      dataIndex: 'amount',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sorter: (a: any, b: any) => a.amount - b.amount,
      render: (v: number) => `${Number(v).toLocaleString()} VND`,
    },
    { title: 'Note', dataIndex: 'note' },
    {
      title: 'Actions',
      dataIndex: 'actions',
      align: 'center' as const,
      width: 90,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      render: (_: any, record: any) => (
        <Popconfirm title="Xóa giao dịch này?" okText="Xóa" cancelText="Hủy" onConfirm={() => onDelete(record.id)}>
          <img src={trash} alt="delete" style={{ width: 18, height: 18, cursor: 'pointer' }} />
        </Popconfirm>
      ),
    },
  ];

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
              <p style={{ paddingLeft: 27 }}>Theo dõi ngân sách và thu chi hằng tháng dễ dàng</p>
            </div>

            <p style={{ fontSize: '30px', padding: '10px', paddingLeft: '37%' }}>📊 Quản Lý Tài Chính Cá Nhân</p>

            <Card style={{ width: '50%', marginLeft: '25%', textAlign: 'center', marginBottom: 16 }}>
              <div style={{ opacity: 0.7 }}>Số tiền còn lại</div>
              <div style={{ fontSize: 18, fontWeight: 600, color: '#16a34a' }}>
                {monthRemaining.toLocaleString()} VND
              </div>
            </Card>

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
              <Form layout="inline" form={form} onFinish={onAdd} style={{ gap: 8 }}>
                <Form.Item name="amount" rules={[{ required: true, message: 'Nhập số tiền!' }]}>
                  <Input type="number" placeholder="Số tiền" style={{ width: 160 }} />
                </Form.Item>

                <Form.Item name="categoryId" rules={[{ required: true, message: 'Chọn danh mục!' }]}>
                  <Select
                    placeholder="Tiền chi tiêu"
                    style={{ width: 150 }}
                    showSearch
                    optionFilterProp="children"
                  >
                    {(monthBlock?.categories || []).map((cat) => {
                      const meta = masterCats.find((m) => m.id === cat.categoryId);
                      const label = meta?.name ?? `Danh mục #${cat.categoryId}`;
                      return (
                        <Option key={cat.categoryId} value={cat.categoryId}>
                          {label}
                        </Option>
                      );
                    })}
                  </Select>
                </Form.Item>

                <Form.Item name="note">
                  <Input placeholder="Ghi chú" style={{ width: 220 }} />
                </Form.Item>

                <Form.Item>
                  <Button type="primary" htmlType="submit">Thêm</Button>
                </Form.Item>
              </Form>
            </Card>

            <br />

            <Card style={{ width: '50%', marginLeft: '25%' }}>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginBottom: 8   }}>
                <p style={{paddingRight:"100px"}}>🧾 Lịch sử giao dịch (theo tháng)</p>
                <Select value={sortOrder} onChange={(v) => setSortOrder(v)} style={{ width: 220 }}>
                  <Option value="asc">Sắp xếp theo giá (tăng dần)</Option>
                  <Option value="desc">Sắp xếp theo giá (giảm dần)</Option>
                </Select>
                <Input.Search
                  placeholder="tìm nội dung"
                  allowClear
                  style={{ width: 220 }}
                  onSearch={(v) => setSearch(v)}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <Table
                columns={columns}
                dataSource={tableData}
                pagination={{ pageSize: 2, showSizeChanger: false }}
                rowKey="key"
              />
            </Card>
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
}
