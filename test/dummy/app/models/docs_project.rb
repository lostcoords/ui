class DocsProject
  include ActiveModel::Model
  include ActiveModel::Attributes

  attribute :name, :string
  attribute :email, :string
  attribute :public, :boolean, default: true
  attribute :owner_id, :integer
  attribute :tags, default: -> { %w[Design] }

  validates :name, presence: true
  validates :email, format: { with: /\A[^@\s]+@[^@\s]+\z/, message: "is not an email address" }, allow_blank: true

  def self.invalid_example
    new(email: "team@example.com").tap(&:validate)
  end
end
